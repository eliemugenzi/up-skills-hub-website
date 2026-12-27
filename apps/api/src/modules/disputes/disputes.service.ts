import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ADMIN_DISPUTES_PAGE_SIZE,
  type AdminDisputeDetail,
  type adminDisputesQuerySchema,
  type AdminDisputesResponse,
  AdminDisputesTab,
  DisputeOutcome,
  DisputeParty,
  type DisputeReason,
  DisputeStatus,
  ErrorCode,
  MessageEvent,
  type openDisputeSchema,
  type resolveDisputeSchema,
  ReviewHideReason,
  Role,
  type TaskDispute,
  TaskStatus,
} from '@up-skills-hub/shared';
import { DataSource } from 'typeorm';
import { type z } from 'zod';
import { ApiException } from '../../common/exceptions/api.exception';
import { type Env } from '../../config/env';
import { AuditService } from '../audit/audit.service';
import { MailerService } from '../mailer/mailer.service';
import { disputeOpenedEmail, disputeResolvedEmail } from '../mailer/templates';
import { MessagesService } from '../messages/messages.service';
import { Task } from '../tasks/task.entity';
import { assertTransition } from '../tasks/task-status';
import { Dispute } from './dispute.entity';
import { canOpenDispute, latestDispute } from './dispute-view';

type OpenInput = z.output<typeof openDisputeSchema>;
type ResolveInput = z.output<typeof resolveDisputeSchema>;
type ListQuery = z.output<typeof adminDisputesQuerySchema>;

const notFound = (what = 'Task') =>
  new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, `${what} not found.`);
const conflict = (message: string) =>
  new ApiException(HttpStatus.CONFLICT, ErrorCode.CONFLICT, message);

/** The task's two people (the employer and the hired trainee). */
interface Parties {
  task_id: string;
  title: string;
  employer_user_id: string;
  employer_name: string;
  employer_contact: string;
  employer_email: string | null;
  employer_phone: string | null;
  trainee_user_id: string;
  trainee_name: string;
  trainee_email: string | null;
  trainee_phone: string | null;
}

const PARTIES = `
  SELECT t.id AS task_id, t.title,
         e.user_id AS employer_user_id, e.name AS employer_name, e.contact_person AS employer_contact,
         eu.email AS employer_email, eu.phone AS employer_phone,
         p.user_id AS trainee_user_id, p.full_name AS trainee_name, pu.email AS trainee_email,
         pu.phone AS trainee_phone
  FROM tasks t
  JOIN employer_profiles e ON e.id = t.employer_profile_id
  JOIN users eu ON eu.id = e.user_id
  JOIN applications a ON a.task_id = t.id AND a.status = 'SELECTED'
  JOIN trainee_profiles p ON p.id = a.trainee_profile_id
  JOIN users pu ON pu.id = p.user_id`;

/**
 * FR-HIR-07 and FR-ADM-06 (AD14). Either side opens a dispute; the task
 * becomes Disputed, which pauses completion and rating while messages stay
 * open. An admin reads the thread and records an outcome: Withdrawn returns
 * the task to where it was, the others close it as Completed.
 */
@Injectable()
export class DisputesService {
  private readonly logger = new Logger(DisputesService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
    private readonly mailer: MailerService,
    private readonly messages: MessagesService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  // Either side

  async open(
    user: { id: string; role: Role },
    taskId: string,
    input: OpenInput,
  ): Promise<TaskDispute> {
    const parties = await this.partiesFor(user.id, taskId);
    const party = this.partyOf(user, parties);
    const publish = await this.dataSource.transaction(async (manager) => {
      const task = await manager.getRepository(Task).findOne({
        where: { id: taskId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!task) throw notFound();
      if (task.status === TaskStatus.DISPUTED) {
        throw conflict('This task already has an open dispute.');
      }
      if (!canOpenDispute(task.status, task.completedAt)) {
        throw conflict(
          'Disputes can be opened while a task is in progress, or up to 14 days after it is completed.',
        );
      }
      assertTransition(task.status, TaskStatus.DISPUTED);
      const [{ seq }] = (await manager.query(
        `SELECT nextval('dispute_reference_seq')::int AS seq`,
      )) as [{ seq: number }];
      const year = new Intl.DateTimeFormat('en', {
        year: 'numeric',
        timeZone: 'Africa/Kigali',
      }).format(new Date());
      const dispute = await manager.getRepository(Dispute).save(
        manager.getRepository(Dispute).create({
          reference: `DSP-${year}-${String(seq).padStart(3, '0')}`,
          taskId,
          openedByUserId: user.id,
          openedByParty: party,
          reason: input.reason,
          description: input.description,
          taskStatusBefore: task.status,
        }),
      );
      await manager.update(Task, { id: taskId }, { status: TaskStatus.DISPUTED });
      await this.audit.record(
        {
          actorId: user.id,
          action: 'dispute.open',
          entity: 'task',
          entityId: taskId,
          metadata: { disputeId: dispute.id, reason: input.reason },
        },
        manager,
      );
      return this.messages.postTaskEvent(manager, taskId, MessageEvent.DISPUTE_OPENED, {
        senderUserId: user.id,
      });
    });
    publish();
    const employerOpened = party === DisputeParty.EMPLOYER;
    const to = employerOpened ? parties.trainee_email : parties.employer_email;
    if (to) {
      const web = this.config.get('WEB_ORIGIN', { infer: true });
      await this.trySend(
        to,
        disputeOpenedEmail(
          { title: parties.title },
          employerOpened ? parties.employer_name : parties.trainee_name,
          employerOpened ? parties.trainee_name : parties.employer_contact,
          `${web}/${employerOpened ? 'trainee' : 'employer'}/messages?task=${taskId}`,
        ),
      );
    }
    return (await latestDispute(this.dataSource, taskId, user.id))!;
  }

  // AD14 (admin)

  async openCount(): Promise<number> {
    const [{ count }] = (await this.dataSource.query(
      `SELECT count(*)::int AS count FROM disputes WHERE status = 'OPEN'`,
    )) as [{ count: number }];
    return count;
  }

  async list(query: ListQuery): Promise<AdminDisputesResponse> {
    const params: unknown[] = [];
    const where = ['true'];
    if (query.reason) {
      params.push(query.reason);
      where.push(`d.reason = $${params.length}`);
    }
    const [counts] = (await this.dataSource.query(
      `SELECT count(*)::int AS all,
              count(*) FILTER (WHERE d.status = 'OPEN')::int AS open,
              count(*) FILTER (WHERE d.status = 'RESOLVED')::int AS resolved
       FROM disputes d WHERE ${where.join(' AND ')}`,
      params,
    )) as [{ all: number; open: number; resolved: number }];
    if (query.tab !== AdminDisputesTab.ALL) {
      params.push(query.tab);
      where.push(`d.status = $${params.length}`);
    }
    const total =
      query.tab === AdminDisputesTab.OPEN
        ? counts.open
        : query.tab === AdminDisputesTab.RESOLVED
          ? counts.resolved
          : counts.all;
    const page = Math.min(query.page, Math.max(1, Math.ceil(total / ADMIN_DISPUTES_PAGE_SIZE)));
    const rows = (await this.dataSource.query(
      `SELECT d.id, d.reference, d.reason, d.status, d.created_at, d.opened_by_party,
              t.id AS task_id, t.title, e.name AS employer_name, p.full_name AS trainee_name
       FROM disputes d JOIN tasks t ON t.id = d.task_id
       JOIN employer_profiles e ON e.id = t.employer_profile_id
       JOIN applications a ON a.task_id = t.id AND a.status = 'SELECTED'
       JOIN trainee_profiles p ON p.id = a.trainee_profile_id
       WHERE ${where.join(' AND ')}
       ORDER BY (d.status = 'OPEN') DESC, d.created_at DESC, d.id
       LIMIT ${ADMIN_DISPUTES_PAGE_SIZE} OFFSET ${(page - 1) * ADMIN_DISPUTES_PAGE_SIZE}`,
      params,
    )) as ListRow[];
    return {
      disputes: rows.map(toRow),
      counts: { ALL: counts.all, OPEN: counts.open, RESOLVED: counts.resolved },
      total,
      page,
      pageSize: ADMIN_DISPUTES_PAGE_SIZE,
    };
  }

  async detail(id: string): Promise<AdminDisputeDetail> {
    const [row] = (await this.dataSource.query(
      `SELECT d.*, d.created_at, t.id AS task_id, t.title, t.status AS task_status,
              t.agreed_budget_rwf, dp.amount_rwf AS paid_rwf, e.name AS employer_name,
              p.full_name AS trainee_name, coalesce(ru.name, ru.email) AS resolved_by_name
       FROM disputes d JOIN tasks t ON t.id = d.task_id
       JOIN employer_profiles e ON e.id = t.employer_profile_id
       JOIN applications a ON a.task_id = t.id AND a.status = 'SELECTED'
       JOIN trainee_profiles p ON p.id = a.trainee_profile_id
       LEFT JOIN direct_payments dp ON dp.task_id = t.id
       LEFT JOIN users ru ON ru.id = d.resolved_by
       WHERE d.id = $1`,
      [id],
    )) as (ListRow & {
      description: string;
      task_status: TaskStatus;
      task_status_before: TaskStatus;
      agreed_budget_rwf: number | null;
      paid_rwf: number | null;
      outcome: DisputeOutcome | null;
      resolution_note: string | null;
      resolved_at: Date | null;
      resolved_by_name: string | null;
      ratings_hidden: boolean;
    })[];
    if (!row) throw notFound('Dispute');
    const parties = (await this.dataSource.query(`${PARTIES} WHERE t.id = $1`, [
      row.task_id,
    ])) as Parties[];
    const contacts = parties[0]!;
    const lines = (await this.dataSource.query(
      `SELECT m.id, m.sender_user_id, m.body, m.file_name, m.file_size, m.event, m.created_at
       FROM messages m JOIN message_threads th ON th.id = m.thread_id
       WHERE th.task_id = $1 ORDER BY m.created_at ASC LIMIT 500`,
      [row.task_id],
    )) as {
      id: string;
      sender_user_id: string | null;
      body: string | null;
      file_name: string | null;
      file_size: number | null;
      event: string | null;
      created_at: Date;
    }[];
    const authorOf = (userId: string | null) =>
      userId === contacts.employer_user_id
        ? { name: contacts.employer_name, role: DisputeParty.EMPLOYER }
        : userId === contacts.trainee_user_id
          ? { name: contacts.trainee_name, role: DisputeParty.TRAINEE }
          : null;
    return {
      ...toRow(row),
      description: row.description,
      taskStatus: row.task_status,
      statusBefore: row.task_status_before,
      agreedBudgetRwf: row.agreed_budget_rwf,
      recordedPaidRwf: row.paid_rwf,
      contacts: {
        employer: {
          name: contacts.employer_name,
          email: contacts.employer_email,
          phone: contacts.employer_phone,
        },
        trainee: {
          name: contacts.trainee_name,
          email: contacts.trainee_email,
          phone: contacts.trainee_phone,
        },
      },
      transcript: lines.map((line) => ({
        id: line.id,
        author: authorOf(line.sender_user_id),
        body: line.body,
        file: line.file_name
          ? { id: line.id, name: line.file_name, sizeBytes: line.file_size ?? 0 }
          : null,
        event: line.event,
        createdAt: line.created_at.toISOString(),
      })),
      outcome: row.outcome,
      resolutionNote: row.resolution_note,
      resolvedAt: row.resolved_at?.toISOString() ?? null,
      resolvedBy: row.resolved_by_name,
      ratingsHidden: row.ratings_hidden,
    };
  }

  async resolve(adminId: string, id: string, input: ResolveInput): Promise<AdminDisputeDetail> {
    const { publish, taskId } = await this.dataSource.transaction(async (manager) => {
      const dispute = await manager.getRepository(Dispute).findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!dispute) throw notFound('Dispute');
      if (dispute.status !== DisputeStatus.OPEN) {
        throw conflict('This dispute is already resolved.');
      }
      const task = await manager.getRepository(Task).findOne({
        where: { id: dispute.taskId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!task) throw notFound();
      const next =
        input.outcome === DisputeOutcome.WITHDRAWN
          ? dispute.taskStatusBefore
          : TaskStatus.COMPLETED;
      assertTransition(task.status, next);
      const now = new Date();
      await manager.update(
        Task,
        { id: task.id },
        {
          status: next,
          // Closing a task that was in progress starts its 14-day rating window now.
          completedAt: next === TaskStatus.COMPLETED ? (task.completedAt ?? now) : task.completedAt,
        },
      );
      await manager.update(
        Dispute,
        { id },
        {
          status: DisputeStatus.RESOLVED,
          outcome: input.outcome,
          resolutionNote: input.note,
          ratingsHidden: input.hideRatings,
          resolvedAt: now,
          resolvedBy: adminId,
        },
      );
      if (input.hideRatings) {
        await manager.query(
          `UPDATE ratings SET hidden = true, hidden_at = now(), hidden_by = $2,
                  hidden_reason = $3, updated_at = now()
           WHERE task_id = $1 AND NOT hidden`,
          [task.id, adminId, ReviewHideReason.RESOLVED_DISPUTE],
        );
      }
      await this.audit.record(
        {
          actorId: adminId,
          action: 'dispute.resolve',
          entity: 'task',
          entityId: task.id,
          metadata: { disputeId: id, outcome: input.outcome, hideRatings: input.hideRatings },
        },
        manager,
      );
      const post = await this.messages.postTaskEvent(
        manager,
        task.id,
        MessageEvent.DISPUTE_RESOLVED,
        { body: input.note },
      );
      return { publish: post, taskId: task.id };
    });
    publish();
    const [parties] = (await this.dataSource.query(`${PARTIES} WHERE t.id = $1`, [
      taskId,
    ])) as Parties[];
    if (parties) {
      const web = this.config.get('WEB_ORIGIN', { infer: true });
      for (const [to, name, path] of [
        [parties.employer_email, parties.employer_contact, 'employer'],
        [parties.trainee_email, parties.trainee_name, 'trainee'],
      ] as const) {
        if (!to) continue;
        await this.trySend(
          to,
          disputeResolvedEmail(
            { title: parties.title },
            name,
            input.outcome,
            input.note,
            `${web}/${path}/messages?task=${taskId}`,
          ),
        );
      }
    }
    return this.detail(id);
  }

  // Helpers

  private async partiesFor(userId: string, taskId: string): Promise<Parties> {
    const [row] = (await this.dataSource.query(
      `${PARTIES} WHERE t.id = $1 AND (e.user_id = $2 OR p.user_id = $2)`,
      [taskId, userId],
    )) as Parties[];
    if (!row) throw notFound();
    return row;
  }

  private partyOf(user: { id: string; role: Role }, parties: Parties): DisputeParty {
    if (user.role === Role.EMPLOYER && parties.employer_user_id === user.id) {
      return DisputeParty.EMPLOYER;
    }
    if (user.role === Role.TRAINEE && parties.trainee_user_id === user.id) {
      return DisputeParty.TRAINEE;
    }
    throw notFound();
  }

  private async trySend(to: string, message: Parameters<MailerService['send']>[1]) {
    try {
      await this.mailer.send(to, message);
    } catch {
      this.logger.warn('A dispute email was not sent.');
    }
  }
}

interface ListRow {
  id: string;
  reference: string;
  reason: DisputeReason;
  status: DisputeStatus;
  created_at: Date;
  opened_by_party: DisputeParty;
  task_id: string;
  title: string;
  employer_name: string;
  trainee_name: string;
}

function toRow(row: ListRow) {
  const employer = { name: row.employer_name, role: DisputeParty.EMPLOYER };
  const trainee = { name: row.trainee_name, role: DisputeParty.TRAINEE };
  const byEmployer = row.opened_by_party === DisputeParty.EMPLOYER;
  return {
    id: row.id,
    reference: row.reference,
    task: { id: row.task_id, title: row.title },
    openedBy: byEmployer ? employer : trainee,
    against: byEmployer ? trainee : employer,
    reason: row.reason,
    openedAt: row.created_at.toISOString(),
    status: row.status,
  };
}
