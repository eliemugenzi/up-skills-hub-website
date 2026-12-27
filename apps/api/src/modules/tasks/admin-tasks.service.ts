import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ADMIN_TASKS_PAGE_SIZE,
  type AdminTaskDetail,
  type AdminTaskListResponse,
  type AdminTaskSummary,
  type adminTaskListQuerySchema,
  ErrorCode,
  PaymentStatus,
  RefundReason,
  RejectReason,
  type rejectTaskSchema,
  TaskReviewTab,
  TaskStatus,
} from '@up-skills-hub/shared';
import { DataSource, type EntityManager } from 'typeorm';
import { type z } from 'zod';
import { ApiException } from '../../common/exceptions/api.exception';
import { type Env } from '../../config/env';
import { AuditService } from '../audit/audit.service';
import { MailerService } from '../mailer/mailer.service';
import { taskApprovedEmail, taskRejectedEmail } from '../mailer/templates';
import { Payment } from '../payments/payment.entity';
import { PaymentsService, toPaymentView } from '../payments/payments.service';
import { Skill } from '../skills/skill.entity';
import { sortSkills, toSkillView } from '../skills/skills.service';
import { Task } from './task.entity';
import { assertTransition } from './task-status';
import { attachmentUrl, kigaliDatePlus } from './tasks.service';

/** Statuses shown on each AD4 tab. */
const TAB_STATUSES: Record<TaskReviewTab, TaskStatus[]> = {
  PENDING: [TaskStatus.PENDING_APPROVAL],
  APPROVED: [
    TaskStatus.OPEN,
    TaskStatus.IN_PROGRESS,
    TaskStatus.COMPLETED,
    TaskStatus.EXPIRED,
    TaskStatus.DISPUTED,
  ],
  REJECTED: [TaskStatus.REJECTED],
};

export const REJECT_REASON_TEXT: Record<RejectReason, string> = {
  UNCLEAR_DESCRIPTION: 'The description is not clear enough for trainees to apply.',
  BUDGET_TOO_LOW: 'The budget is too low for the work described.',
  NOT_ALLOWED: 'The task is not allowed on the Up Skills Hub Talent Marketplace.',
  OTHER: 'The task needs changes before it can go live.',
};

const logoUrl = (name: string | null) => (name ? `/api/employers/logos/${name}` : null);

interface TaskRow {
  id: string;
  reference: string;
  title: string;
  budget_rwf: number;
  fee_rwf: number;
  status: TaskStatus;
  submitted_at: Date | null;
  reviewed_at: Date | null;
  employer_id: string;
  employer_name: string;
  employer_logo: string | null;
  fee_paid: boolean;
}

/**
 * AD4 Task approvals (FR-ADM-04, FR-PST-04): paid tasks wait here. Approving
 * opens the task (a deadline in days starts counting now); rejecting needs a
 * reason, emails the employer and refunds the fee (SRD Q3).
 */
@Injectable()
export class AdminTasksService {
  private readonly logger = new Logger(AdminTasksService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly payments: PaymentsService,
    private readonly audit: AuditService,
    private readonly mailer: MailerService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async list(query: z.output<typeof adminTaskListQuerySchema>): Promise<AdminTaskListResponse> {
    const params: unknown[] = [TAB_STATUSES[query.tab]];
    let search = '';
    if (query.q) {
      params.push(`%${query.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
      search = `AND (t.title ILIKE $2 OR t.reference ILIKE $2 OR e.name ILIKE $2)`;
    }
    const from = `FROM tasks t JOIN employer_profiles e ON e.id = t.employer_profile_id
      WHERE t.status = ANY($1::task_status[]) ${search}`;
    const [{ count }] = (await this.dataSource.query(
      `SELECT count(*)::int AS count ${from}`,
      params,
    )) as [{ count: number }];
    const page = Math.min(query.page, Math.max(1, Math.ceil(count / ADMIN_TASKS_PAGE_SIZE)));
    // Oldest first while waiting (first come, first served); newest first once reviewed.
    const order =
      query.tab === TaskReviewTab.PENDING ? 't.submitted_at ASC' : 't.reviewed_at DESC NULLS LAST';
    const rows = (await this.dataSource.query(
      `SELECT t.id, t.reference, t.title, t.budget_rwf, t.fee_rwf, t.status, t.submitted_at,
              t.reviewed_at, e.id AS employer_id, e.name AS employer_name,
              e.logo_url AS employer_logo,
              EXISTS (SELECT 1 FROM payments p WHERE p.task_id = t.id AND p.status = 'PAID') AS fee_paid
       ${from}
       ORDER BY ${order}, t.id
       LIMIT ${ADMIN_TASKS_PAGE_SIZE} OFFSET ${(page - 1) * ADMIN_TASKS_PAGE_SIZE}`,
      params,
    )) as TaskRow[];
    const skills = await this.skillsOf(rows.map((row) => row.id));
    const counts = (await this.dataSource.query(
      `SELECT
         count(*) FILTER (WHERE status = ANY($1::task_status[]))::int AS "PENDING",
         count(*) FILTER (WHERE status = ANY($2::task_status[]))::int AS "APPROVED",
         count(*) FILTER (WHERE status = ANY($3::task_status[]))::int AS "REJECTED"
       FROM tasks`,
      [TAB_STATUSES.PENDING, TAB_STATUSES.APPROVED, TAB_STATUSES.REJECTED],
    )) as [AdminTaskListResponse['counts']];
    return {
      tasks: rows.map((row) => toSummary(row, skills.get(row.id) ?? [])),
      total: count,
      page,
      pageSize: ADMIN_TASKS_PAGE_SIZE,
      counts: counts[0],
    };
  }

  async detail(taskId: string): Promise<AdminTaskDetail> {
    return this.detailIn(this.dataSource.manager, taskId);
  }

  async approve(actorId: string, taskId: string): Promise<AdminTaskDetail> {
    const task = await this.dataSource.transaction(async (manager) => {
      const row = await this.lockTask(manager, taskId);
      assertTransition(row.status, TaskStatus.OPEN);
      const now = new Date();
      row.status = TaskStatus.OPEN;
      row.approvedAt = now;
      row.reviewedAt = now;
      row.reviewedBy = actorId;
      if (row.deadlineDays && !row.deadlineOn)
        row.deadlineOn = kigaliDatePlus(row.deadlineDays, now);
      await manager.getRepository(Task).save(row);
      await this.audit.record(
        {
          actorId,
          action: 'task.approve',
          entity: 'task',
          entityId: row.id,
          metadata: { reference: row.reference },
        },
        manager,
      );
      return row;
    });
    const employer = await this.employerContact(task.employerProfileId);
    if (employer?.email) {
      const deadline = task.deadlineOn
        ? new Intl.DateTimeFormat('en-GB', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            timeZone: 'UTC',
          }).format(new Date(`${task.deadlineOn}T12:00:00Z`))
        : '';
      await this.trySend(
        employer.email,
        taskApprovedEmail(
          { title: task.title, deadline },
          employer.contactPerson,
          new URL('/employer', this.config.get('WEB_ORIGIN', { infer: true })).toString(),
        ),
      );
    }
    return this.detail(taskId);
  }

  async reject(
    actorId: string,
    taskId: string,
    input: z.output<typeof rejectTaskSchema>,
  ): Promise<AdminTaskDetail> {
    const { task, refunded } = await this.dataSource.transaction(async (manager) => {
      const row = await this.lockTask(manager, taskId);
      assertTransition(row.status, TaskStatus.REJECTED);
      const now = new Date();
      row.status = TaskStatus.REJECTED;
      row.reviewedAt = now;
      row.reviewedBy = actorId;
      row.rejectReason = input.reason;
      row.rejectMessage = input.message || null;
      await manager.getRepository(Task).save(row);
      await this.audit.record(
        {
          actorId,
          action: 'task.reject',
          entity: 'task',
          entityId: row.id,
          metadata: { reference: row.reference, reason: input.reason, message: input.message },
        },
        manager,
      );
      // SRD Q3: a rejected task's fee is refunded in full, straight away.
      const paid = await manager
        .getRepository(Payment)
        .findOneBy({ taskId: row.id, status: PaymentStatus.PAID });
      const payment = paid
        ? await this.payments.refund(manager, paid.id, actorId, RefundReason.TASK_REJECTED, '')
        : null;
      return { task: row, refunded: payment?.amountRwf ?? null };
    });
    const employer = await this.employerContact(task.employerProfileId);
    if (employer?.email) {
      await this.trySend(
        employer.email,
        taskRejectedEmail(
          {
            title: task.title,
            reason: REJECT_REASON_TEXT[input.reason],
            message: input.message,
            refundRwf: refunded,
          },
          employer.contactPerson,
          new URL('/jobs/new', this.config.get('WEB_ORIGIN', { infer: true })).toString(),
        ),
      );
    }
    return this.detail(taskId);
  }

  private async detailIn(manager: EntityManager, taskId: string): Promise<AdminTaskDetail> {
    const task = await manager.getRepository(Task).findOne({
      where: { id: taskId },
      relations: { employer: { user: true }, skills: true },
    });
    // Tasks never paid for are the employer's drafts, not for review.
    if (!task?.employer?.user || !task.submittedAt) {
      throw new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'Task not found.');
    }
    const [payment, reviewer, posted] = await Promise.all([
      manager.getRepository(Payment).findOne({
        where: { taskId: task.id },
        order: { paidAt: { direction: 'DESC', nulls: 'LAST' }, createdAt: 'DESC' },
      }),
      task.reviewedBy
        ? (manager.query(`SELECT coalesce(name, email) AS name FROM users WHERE id = $1`, [
            task.reviewedBy,
          ]) as Promise<{ name: string }[]>)
        : Promise.resolve([]),
      manager.getRepository(Task).countBy({ employerProfileId: task.employerProfileId }),
    ]);
    const employer = task.employer;
    const user = employer.user!;
    return {
      id: task.id,
      reference: task.reference,
      title: task.title,
      employer: { id: employer.id, name: employer.name, logoUrl: logoUrl(employer.logoUrl) },
      budgetRwf: task.budgetRwf,
      feeRwf: task.feeRwf,
      feePaid: payment?.status === PaymentStatus.PAID,
      skills: sortSkills(task.skills ?? []).map(toSkillView),
      status: task.status,
      submittedAt: task.submittedAt?.toISOString() ?? null,
      reviewedAt: task.reviewedAt?.toISOString() ?? null,
      description: task.description,
      deadlineDays: task.deadlineDays,
      deadlineOn: task.deadlineOn,
      attachments: task.attachments.map((file) => ({
        name: file.name,
        url: attachmentUrl(task.id, file.key),
        size: file.size,
      })),
      rejectReason: task.rejectReason,
      rejectMessage: task.rejectMessage,
      reviewedBy: reviewer[0]?.name ?? null,
      payment: payment ? toPaymentView(payment) : null,
      employerDetails: {
        contactPerson: employer.contactPerson,
        email: user.email ?? '',
        phone: user.phone,
        approvedAt: employer.approvedAt?.toISOString() ?? null,
        tasksPosted: posted,
      },
    };
  }

  private async lockTask(manager: EntityManager, taskId: string) {
    const task = await manager
      .getRepository(Task)
      .findOne({ where: { id: taskId }, lock: { mode: 'pessimistic_write' } });
    if (!task) throw new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'Task not found.');
    return task;
  }

  private async employerContact(employerProfileId: string) {
    const [row] = (await this.dataSource.query(
      `SELECT e.contact_person, u.email FROM employer_profiles e JOIN users u ON u.id = e.user_id
       WHERE e.id = $1`,
      [employerProfileId],
    )) as { contact_person: string; email: string | null }[];
    return row ? { contactPerson: row.contact_person, email: row.email } : null;
  }

  private async skillsOf(taskIds: string[]) {
    const map = new Map<string, Skill[]>();
    if (!taskIds.length) return map;
    const rows = (await this.dataSource.query(
      `SELECT ts.task_id, s.id, s.name, s.category FROM task_skills ts
       JOIN skills s ON s.id = ts.skill_id WHERE ts.task_id = ANY($1::uuid[])`,
      [taskIds],
    )) as (Skill & { task_id: string })[];
    for (const { task_id: taskId, ...skill } of rows) {
      map.set(taskId, [...(map.get(taskId) ?? []), skill as Skill]);
    }
    return map;
  }

  private async trySend(to: string, message: Parameters<MailerService['send']>[1]) {
    try {
      await this.mailer.send(to, message);
    } catch {
      this.logger.warn(`Email "${message.subject}" was not sent; the review is saved.`);
    }
  }
}

function toSummary(row: TaskRow, skills: Skill[]): AdminTaskSummary {
  return {
    id: row.id,
    reference: row.reference,
    title: row.title,
    employer: { id: row.employer_id, name: row.employer_name, logoUrl: logoUrl(row.employer_logo) },
    budgetRwf: row.budget_rwf,
    feeRwf: row.fee_rwf,
    feePaid: row.fee_paid,
    skills: sortSkills(skills).map(toSkillView),
    status: row.status,
    submittedAt: row.submitted_at?.toISOString() ?? null,
    reviewedAt: row.reviewed_at?.toISOString() ?? null,
  };
}
