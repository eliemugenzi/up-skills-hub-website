import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  type ApplicantCard,
  ApplicationStatus,
  type ApplyForTaskInput,
  ApplyBlock,
  ErrorCode,
  type InvitableTask,
  JOB_BUDGET_RANGES,
  JobDeadline,
  type JobCard,
  type JobDetail,
  type jobListQuerySchema,
  type JobListResponse,
  JOBS_PAGE_SIZE,
  JobSort,
  MY_JOBS_PAGE_SIZE,
  MY_JOBS_TAB_STATUSES,
  type MyApplication,
  type MyJob,
  type myJobsQuerySchema,
  type MyJobsResponse,
  MyJobsTab,
  PaymentStatus,
  RefundReason,
  Role,
  type SkillCategory,
  TaskStatus,
} from '@up-skills-hub/shared';
import { DataSource, type EntityManager } from 'typeorm';
import { type z } from 'zod';
import { type AuthUser } from '../../common/decorators/auth.decorators';
import { ApiException } from '../../common/exceptions/api.exception';
import { type Env } from '../../config/env';
import { AuditService } from '../audit/audit.service';
import { logoUrl } from '../employers/company-profile.service';
import { MailerService } from '../mailer/mailer.service';
import { newApplicationEmail, taskCancelledEmail, taskInviteEmail } from '../mailer/templates';
import { Payment } from '../payments/payment.entity';
import { PaymentsService } from '../payments/payments.service';
import { sortSkills } from '../skills/skills.service';
import { TraineeProfile } from '../trainees/trainee-profile.entity';
import { ownFileUrl } from '../trainees/trainee-profile.service';
import { Application } from './application.entity';
import { Task } from './task.entity';
import { TaskInvite } from './task-invite.entity';
import { assertTransition } from './task-status';
import { attachmentUrl } from './tasks.service';

type ListQuery = z.output<typeof jobListQuerySchema>;
type MyJobsQuery = z.output<typeof myJobsQuerySchema>;

/** Today in Kigali, in SQL. */
/** Trainees' visible ratings of the task's employer (`e` is employer_profiles). */
export const EMPLOYER_RATING = `
  (SELECT round(avg(r.stars)::numeric, 1)::float FROM ratings r
   WHERE r.ratee_user_id = e.user_id AND NOT r.hidden) AS employer_rating,
  (SELECT count(*)::int FROM ratings r
   WHERE r.ratee_user_id = e.user_id AND NOT r.hidden) AS employer_rating_count`;

export const employerRating = (row: {
  employer_rating: number | null;
  employer_rating_count: number;
}) =>
  row.employer_rating !== null
    ? { average: row.employer_rating, count: row.employer_rating_count }
    : null;

export const KIGALI_TODAY = `(now() AT TIME ZONE 'Africa/Kigali')::date`;

/**
 * Taking applications (FR-JOB-01, FR-JOB-05): open, the deadline not yet
 * passed (the daily job marks overdue tasks EXPIRED), and the employer still
 * active. `t` is tasks, `eu` the employer's user.
 */
const TAKING_APPLICATIONS = `
  t.status = 'OPEN' AND t.deadline_on >= ${KIGALI_TODAY} AND eu.status = 'ACTIVE'`;

/** Applications that count: withdrawn ones don't. */
const ACTIVE_APPLICATIONS = `
  (SELECT count(*)::int FROM applications a
   WHERE a.task_id = t.id AND a.status <> 'WITHDRAWN')`;

interface CardRow {
  id: string;
  reference: string;
  title: string;
  description: string;
  budget_rwf: number;
  deadline_on: string;
  days_left: number;
  employer_name: string;
  logo_url: string | null;
  employer_rating: number | null;
  employer_rating_count: number;
  approved_at: Date | null;
  applicant_count: number;
}

const notFound = () =>
  new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'Task not found.');
const conflict = (message: string) =>
  new ApiException(HttpStatus.CONFLICT, ErrorCode.CONFLICT, message);

/** A plain-text start of the description for cards. */
function excerpt(text: string, max = 220): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length <= max ? flat : `${flat.slice(0, max - 1).trimEnd()}…`;
}

/**
 * M3 Browse Jobs, M4 Task details and apply, E2 My Jobs and M2 Hire Now
 * (Phase 3, PR 4). Reviewing and hiring applicants is in HiringService.
 */
@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly payments: PaymentsService,
    private readonly audit: AuditService,
    private readonly mailer: MailerService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  // M3

  async list(query: ListQuery): Promise<JobListResponse> {
    const where = [TAKING_APPLICATIONS];
    const params: unknown[] = [];
    const param = (value: unknown) => {
      params.push(value);
      return `$${params.length}`;
    };
    if (query.skill.length) {
      where.push(
        `EXISTS (SELECT 1 FROM task_skills ts WHERE ts.task_id = t.id AND ts.skill_id = ANY(${param(query.skill)}::uuid[]))`,
      );
    }
    if (query.budget) {
      const range = JOB_BUDGET_RANGES[query.budget];
      where.push(`t.budget_rwf >= ${param(range.min)}`);
      if (range.max !== null) where.push(`t.budget_rwf <= ${param(range.max)}`);
    }
    if (query.deadline) {
      const left = `(t.deadline_on - ${KIGALI_TODAY})`;
      where.push(
        query.deadline === JobDeadline.WITHIN_7_DAYS
          ? `${left} <= 7`
          : query.deadline === JobDeadline.FROM_7_TO_30_DAYS
            ? `${left} BETWEEN 8 AND 30`
            : `${left} > 30`,
      );
    }
    if (query.q) {
      const like = param(`%${query.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
      where.push(`(t.title ILIKE ${like} OR t.description ILIKE ${like} OR e.name ILIKE ${like}
        OR EXISTS (SELECT 1 FROM task_skills ts JOIN skills s ON s.id = ts.skill_id
                   WHERE ts.task_id = t.id AND s.name ILIKE ${like}))`);
    }
    const from = `FROM tasks t JOIN employer_profiles e ON e.id = t.employer_profile_id
                  JOIN users eu ON eu.id = e.user_id WHERE ${where.join(' AND ')}`;

    const [{ count }] = (await this.dataSource.query(
      `SELECT count(*)::int AS count ${from}`,
      params,
    )) as [{ count: number }];
    const page = Math.min(query.page, Math.max(1, Math.ceil(count / JOBS_PAGE_SIZE)));
    const order =
      query.sort === JobSort.BUDGET_HIGH
        ? 't.budget_rwf DESC, t.approved_at DESC'
        : query.sort === JobSort.DEADLINE_SOON
          ? 't.deadline_on ASC, t.approved_at DESC'
          : 't.approved_at DESC';
    const rows = (await this.dataSource.query(
      `SELECT ${this.cardColumns()} ${from}
       ORDER BY ${order}, t.id LIMIT ${JOBS_PAGE_SIZE} OFFSET ${(page - 1) * JOBS_PAGE_SIZE}`,
      params,
    )) as CardRow[];
    const skills = await this.skillsOf(rows.map((row) => row.id));

    const skillCounts = (await this.dataSource.query(
      `SELECT s.id, s.name, s.category, count(*)::int AS count
       FROM task_skills ts JOIN skills s ON s.id = ts.skill_id AND s.visible
       JOIN tasks t ON t.id = ts.task_id
       JOIN employer_profiles e ON e.id = t.employer_profile_id JOIN users eu ON eu.id = e.user_id
       WHERE ${TAKING_APPLICATIONS}
       GROUP BY s.id ORDER BY count(*) DESC, s.name LIMIT 20`,
    )) as { id: string; name: string; category: SkillCategory; count: number }[];

    return {
      jobs: rows.map((row) => this.toCard(row, skills.get(row.id) ?? [])),
      total: count,
      page,
      pageSize: JOBS_PAGE_SIZE,
      skillCounts,
    };
  }

  // M4

  async detail(viewer: AuthUser | null, taskId: string): Promise<JobDetail> {
    const [row] = (await this.dataSource.query(
      `SELECT ${this.cardColumns()}, t.status, t.deadline_days, t.attachments, t.reject_message,
              e.user_id AS owner_id, (${TAKING_APPLICATIONS}) AS taking
       FROM tasks t JOIN employer_profiles e ON e.id = t.employer_profile_id
       JOIN users eu ON eu.id = e.user_id
       WHERE t.id = $1`,
      [taskId],
    )) as (CardRow & {
      status: TaskStatus;
      deadline_days: number | null;
      attachments: { key: string; name: string; size: number }[];
      reject_message: string | null;
      owner_id: string;
      taking: boolean;
    })[];
    if (!row) throw notFound();

    const isOwner = viewer?.id === row.owner_id;
    const isAdmin = viewer?.role === Role.ADMIN;
    // Before approval (unpaid, in review, turned down) only the employer and admins see it.
    if (!row.approved_at && !isOwner && !isAdmin) throw notFound();
    const trainee = viewer?.role === Role.TRAINEE ? await this.traineeOf(viewer.id) : null;
    const application = trainee
      ? await this.dataSource
          .getRepository(Application)
          .findOneBy({ taskId, traineeProfileId: trainee.id })
      : null;
    // Closed tasks stay readable for their employer, admins and applicants only.
    if (!row.taking && !isOwner && !isAdmin && !application) throw notFound();
    const invited = trainee
      ? await this.dataSource
          .getRepository(TaskInvite)
          .existsBy({ taskId, traineeProfileId: trainee.id })
      : false;

    const applied = application && application.status !== ApplicationStatus.WITHDRAWN;
    const canApply = Boolean(trainee) && row.taking && !applied;
    const block = !viewer
      ? ApplyBlock.SIGNED_OUT
      : viewer.role !== Role.TRAINEE
        ? ApplyBlock.NOT_TRAINEE
        : !row.taking && !applied
          ? ApplyBlock.CLOSED
          : null;
    const skills = await this.skillsOf([row.id]);
    const showFiles = Boolean(trainee) || isOwner || isAdmin;
    return {
      ...this.toCard(row, skills.get(row.id) ?? []),
      deadlineOn: row.deadline_on ?? null,
      postedAt: row.approved_at?.toISOString() ?? null,
      rejectMessage:
        (isOwner || isAdmin) && row.status === TaskStatus.REJECTED ? row.reject_message : null,
      description: row.description,
      status: row.status,
      deadlineDays: row.deadline_days,
      attachments: showFiles
        ? row.attachments.map((file) => ({
            name: file.name,
            size: file.size,
            url: attachmentUrl(row.id, file.key),
          }))
        : [],
      viewer: {
        canApply,
        block,
        application: application ? toMyApplication(application) : null,
        invited,
        isOwner,
      },
    };
  }

  /** The apply drawer's preview of what the employer will see. */
  async applicantCard(userId: string): Promise<ApplicantCard> {
    const trainee = await this.traineeOf(userId);
    if (!trainee) throw notFound();
    const skills = (await this.dataSource.query(
      `SELECT s.id, s.name, s.category FROM trainee_skills ts JOIN skills s ON s.id = ts.skill_id
       WHERE ts.trainee_profile_id = $1 AND s.visible ORDER BY ts.sort_order LIMIT 3`,
      [trainee.id],
    )) as { id: string; name: string; category: SkillCategory }[];
    return {
      fullName: trainee.fullName,
      photoUrl: trainee.photoUrl ? ownFileUrl(trainee.photoUrl) : null,
      headline: trainee.headline,
      skills,
      slug: trainee.showPublicly ? trainee.slug : null,
    };
  }

  async apply(userId: string, taskId: string, input: ApplyForTaskInput): Promise<MyApplication> {
    const result = await this.dataSource.transaction(async (manager) => {
      const trainee = await this.traineeOf(userId, manager);
      if (!trainee) throw notFound();
      const task = await this.openTask(manager, taskId);
      const repo = manager.getRepository(Application);
      let application = await repo.findOne({
        where: { taskId, traineeProfileId: trainee.id },
        lock: { mode: 'pessimistic_write' },
      });
      if (application && application.status !== ApplicationStatus.WITHDRAWN) {
        throw conflict('You already applied to this task.');
      }
      application ??= repo.create({ taskId, traineeProfileId: trainee.id });
      Object.assign(application, {
        status: ApplicationStatus.PENDING,
        coverMessage: input.coverMessage,
        proposedPriceRwf: input.proposedPriceRwf,
        deliveryDays: input.deliveryDays,
        appliedAt: new Date(),
        withdrawnAt: null,
      });
      try {
        await repo.save(application);
      } catch (error) {
        // Two submissions at once: the unique constraint keeps one.
        if ((error as { code?: string }).code === '23505') {
          throw conflict('You already applied to this task.');
        }
        throw error;
      }
      return { application, task, trainee };
    });
    void this.notifyApplied(result.task, result.trainee.fullName, input);
    return toMyApplication(result.application);
  }

  async withdraw(userId: string, taskId: string): Promise<MyApplication> {
    return this.dataSource.transaction(async (manager) => {
      const trainee = await this.traineeOf(userId, manager);
      if (!trainee) throw notFound();
      const repo = manager.getRepository(Application);
      const application = await repo.findOne({
        where: { taskId, traineeProfileId: trainee.id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!application) throw notFound();
      const withdrawable: ApplicationStatus[] = [
        ApplicationStatus.PENDING,
        ApplicationStatus.SHORTLISTED,
      ];
      if (!withdrawable.includes(application.status)) {
        throw conflict('This application can no longer be withdrawn.');
      }
      application.status = ApplicationStatus.WITHDRAWN;
      application.withdrawnAt = new Date();
      await repo.save(application);
      return toMyApplication(application);
    });
  }

  // E2

  async myJobs(userId: string, query: MyJobsQuery): Promise<MyJobsResponse> {
    const employerId = await this.employerIdOf(userId);
    const params: unknown[] = [employerId];
    let search = '';
    if (query.q) {
      params.push(`%${query.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
      search = ` AND (t.title ILIKE $2 OR EXISTS (SELECT 1 FROM task_skills ts JOIN skills s
                 ON s.id = ts.skill_id WHERE ts.task_id = t.id AND s.name ILIKE $2))`;
    }
    const base = `FROM tasks t WHERE t.employer_profile_id = $1${search}`;
    const statusRows = (await this.dataSource.query(
      `SELECT t.status, count(*)::int AS count ${base} GROUP BY t.status`,
      params,
    )) as { status: TaskStatus; count: number }[];
    const byStatus = new Map(statusRows.map((row) => [row.status, row.count]));
    // Unpaid tasks the employer discarded are theirs to forget, not "closed".
    const discarded = (await this.dataSource.query(
      `SELECT count(*)::int AS count ${base} AND t.status = 'CANCELLED' AND t.submitted_at IS NULL`,
      params,
    )) as [{ count: number }];
    const counts = { ALL: 0 } as Record<MyJobsTab, number>;
    for (const [tab, statuses] of Object.entries(MY_JOBS_TAB_STATUSES)) {
      counts[tab as MyJobsTab] = statuses.reduce(
        (sum, status) => sum + (byStatus.get(status) ?? 0),
        0,
      );
    }
    counts.CLOSED -= discarded[0].count;
    counts.ALL = Object.entries(counts).reduce(
      (sum, [tab, n]) => (tab === 'ALL' ? sum : sum + n),
      0,
    );

    const statuses = query.tab === MyJobsTab.ALL ? null : MY_JOBS_TAB_STATUSES[query.tab];
    const tabWhere = `${statuses ? ` AND t.status = ANY($${params.length + 1}::task_status[])` : ''}
      AND NOT (t.status = 'CANCELLED' AND t.submitted_at IS NULL)`;
    const tabParams = statuses ? [...params, statuses] : params;
    const total = counts[query.tab];
    const page = Math.min(query.page, Math.max(1, Math.ceil(total / MY_JOBS_PAGE_SIZE)));
    const rows = (await this.dataSource.query(
      `SELECT t.id, t.reference, t.title, t.budget_rwf, t.status, t.deadline_days, t.deadline_on::text AS deadline_on,
              t.created_at, t.reject_message, ${ACTIVE_APPLICATIONS} AS applicant_count
       ${base}${tabWhere}
       ORDER BY t.created_at DESC, t.id
       LIMIT ${MY_JOBS_PAGE_SIZE} OFFSET ${(page - 1) * MY_JOBS_PAGE_SIZE}`,
      tabParams,
    )) as {
      id: string;
      reference: string;
      title: string;
      budget_rwf: number;
      status: TaskStatus;
      deadline_days: number | null;
      deadline_on: string | null;
      created_at: Date;
      reject_message: string | null;
      applicant_count: number;
    }[];
    const skills = await this.skillsOf(rows.map((row) => row.id));
    return {
      jobs: rows.map((row): MyJob => ({
        id: row.id,
        reference: row.reference,
        title: row.title,
        skills: skills.get(row.id) ?? [],
        budgetRwf: row.budget_rwf,
        status: row.status,
        deadlineDays: row.deadline_days,
        deadlineOn: row.deadline_on,
        createdAt: row.created_at.toISOString(),
        applicantCount: row.applicant_count,
        rejectMessage: row.status === TaskStatus.REJECTED ? row.reject_message : null,
        cancel: cancelKind(row.status),
      })),
      total,
      page,
      pageSize: MY_JOBS_PAGE_SIZE,
      counts,
    };
  }

  /**
   * E2 Cancel (FR-EMP-03): unpaid tasks are dropped, tasks waiting for
   * approval are refunded (simulated), open tasks keep the fee (SRD Q3) and
   * their applicants are told.
   */
  async cancel(userId: string, taskId: string): Promise<{ refunded: boolean }> {
    const employerId = await this.employerIdOf(userId);
    const outcome = await this.dataSource.transaction(async (manager) => {
      const task = await manager.getRepository(Task).findOne({
        where: { id: taskId, employerProfileId: employerId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!task) throw notFound();
      const kind = cancelKind(task.status);
      if (!kind) throw conflict('This task can no longer be cancelled.');
      assertTransition(task.status, TaskStatus.CANCELLED);
      let refunded = false;
      if (kind === 'DISCARD') {
        await manager.query(
          `UPDATE payments SET status = 'FAILED', failure = 'CANCELLED', updated_at = now()
           WHERE task_id = $1 AND status = 'PENDING'`,
          [task.id],
        );
      } else if (kind === 'REFUND') {
        const paid = await manager
          .getRepository(Payment)
          .findOneBy({ taskId: task.id, status: PaymentStatus.PAID });
        if (paid) {
          await this.payments.refund(
            manager,
            paid.id,
            userId,
            RefundReason.OTHER,
            'Cancelled by the employer before approval.',
          );
          refunded = true;
        }
      }
      // The refund may already have cancelled it; save the final state either way.
      await manager.update(Task, { id: task.id }, { status: TaskStatus.CANCELLED });
      await this.audit.record(
        {
          actorId: userId,
          action: 'task.cancel',
          entity: 'task',
          entityId: task.id,
          metadata: { from: task.status, refunded },
        },
        manager,
      );
      const applicants =
        kind === 'NO_REFUND'
          ? ((await manager.query(
              `SELECT p.full_name, u.email FROM applications a
               JOIN trainee_profiles p ON p.id = a.trainee_profile_id JOIN users u ON u.id = p.user_id
               WHERE a.task_id = $1 AND a.status <> 'WITHDRAWN' AND u.email IS NOT NULL`,
              [task.id],
            )) as { full_name: string; email: string }[])
          : [];
      return { refunded, title: task.title, applicants };
    });
    const jobsUrl = `${this.web()}/jobs`;
    for (const applicant of outcome.applicants) {
      await this.trySend(
        applicant.email,
        taskCancelledEmail({ title: outcome.title }, applicant.full_name, jobsUrl),
      );
    }
    return { refunded: outcome.refunded };
  }

  // M2 Hire Now

  async invitableTasks(userId: string, slug: string): Promise<InvitableTask[]> {
    const employerId = await this.employerIdOf(userId);
    const trainee = await this.publicTrainee(slug);
    const rows = (await this.dataSource.query(
      `SELECT t.id, t.title, t.budget_rwf, t.deadline_on::text AS deadline_on,
              EXISTS (SELECT 1 FROM task_invites i WHERE i.task_id = t.id AND i.trainee_profile_id = $2) AS invited,
              EXISTS (SELECT 1 FROM applications a WHERE a.task_id = t.id
                      AND a.trainee_profile_id = $2 AND a.status <> 'WITHDRAWN') AS applied
       FROM tasks t JOIN employer_profiles e ON e.id = t.employer_profile_id
       JOIN users eu ON eu.id = e.user_id
       WHERE t.employer_profile_id = $1 AND ${TAKING_APPLICATIONS}
       ORDER BY t.approved_at DESC`,
      [employerId, trainee.id],
    )) as {
      id: string;
      title: string;
      budget_rwf: number;
      deadline_on: string;
      invited: boolean;
      applied: boolean;
    }[];
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      budgetRwf: row.budget_rwf,
      deadlineOn: row.deadline_on,
      invited: row.invited,
      applied: row.applied,
    }));
  }

  async invite(userId: string, taskId: string, slug: string): Promise<InvitableTask[]> {
    const employerId = await this.employerIdOf(userId);
    const trainee = await this.publicTrainee(slug);
    const tasks = await this.invitableTasks(userId, slug);
    const task = tasks.find((item) => item.id === taskId);
    if (!task) throw notFound();
    if (task.applied) throw conflict('They already applied to this task.');
    if (task.invited) throw conflict('You already invited them to this task.');
    await this.dataSource
      .getRepository(TaskInvite)
      .createQueryBuilder()
      .insert()
      .values({ taskId, traineeProfileId: trainee.id })
      .orIgnore()
      .execute();
    const [employer] = (await this.dataSource.query(
      `SELECT name FROM employer_profiles WHERE id = $1`,
      [employerId],
    )) as [{ name: string }];
    if (trainee.email) {
      await this.trySend(
        trainee.email,
        taskInviteEmail(
          { title: task.title, budgetRwf: task.budgetRwf, deadline: longDate(task.deadlineOn) },
          employer.name,
          trainee.fullName,
          `${this.web()}/jobs/${task.id}`,
        ),
      );
    }
    await this.audit.record({
      actorId: userId,
      action: 'task.invite',
      entity: 'task',
      entityId: taskId,
      metadata: { traineeProfileId: trainee.id },
    });
    return tasks.map((item) => (item.id === taskId ? { ...item, invited: true } : item));
  }

  // Helpers

  private cardColumns() {
    return `t.id, t.reference, t.title, t.description, t.budget_rwf, t.deadline_on::text AS deadline_on,
            greatest(t.deadline_on - ${KIGALI_TODAY}, 0) AS days_left,
            e.name AS employer_name, e.logo_url, t.approved_at, ${ACTIVE_APPLICATIONS} AS applicant_count,
            ${EMPLOYER_RATING}`;
  }

  private toCard(row: CardRow, skills: JobDetail['skills']): JobCard {
    return {
      id: row.id,
      reference: row.reference,
      title: row.title,
      excerpt: excerpt(row.description),
      budgetRwf: row.budget_rwf,
      deadlineOn: row.deadline_on,
      daysLeft: Number(row.days_left),
      skills,
      employer: {
        name: row.employer_name,
        logoUrl: logoUrl(row.logo_url),
        rating: employerRating(row),
      },
      // Lists only hold approved tasks; detail() overrides this for unapproved ones.
      postedAt: row.approved_at?.toISOString() ?? '',
      applicantCount: row.applicant_count,
    };
  }

  private async skillsOf(taskIds: string[]) {
    const map = new Map<string, JobDetail['skills']>();
    if (!taskIds.length) return map;
    const rows = (await this.dataSource.query(
      `SELECT ts.task_id, s.id, s.name, s.category FROM task_skills ts
       JOIN skills s ON s.id = ts.skill_id WHERE ts.task_id = ANY($1::uuid[])`,
      [taskIds],
    )) as { task_id: string; id: string; name: string; category: SkillCategory }[];
    for (const row of sortSkills(rows)) {
      const list = map.get(row.task_id) ?? [];
      list.push({ id: row.id, name: row.name, category: row.category });
      map.set(row.task_id, list);
    }
    return map;
  }

  /** The signed-in trainee's or intern's profile, if their account is active. */
  private async traineeOf(userId: string, manager: EntityManager = this.dataSource.manager) {
    const profile = await manager
      .getRepository(TraineeProfile)
      .findOne({ where: { userId }, relations: { user: true } });
    return profile?.user?.status === 'ACTIVE' ? profile : null;
  }

  private async openTask(manager: EntityManager, taskId: string) {
    const [row] = (await manager.query(
      `SELECT t.id, t.title, e.contact_person, eu.email
       FROM tasks t JOIN employer_profiles e ON e.id = t.employer_profile_id
       JOIN users eu ON eu.id = e.user_id
       WHERE t.id = $1 AND t.approved_at IS NOT NULL`,
      [taskId],
    )) as { id: string; title: string; contact_person: string; email: string }[];
    if (!row) throw notFound();
    const [{ taking }] = (await manager.query(
      `SELECT (${TAKING_APPLICATIONS}) AS taking FROM tasks t
       JOIN employer_profiles e ON e.id = t.employer_profile_id JOIN users eu ON eu.id = e.user_id
       WHERE t.id = $1`,
      [taskId],
    )) as [{ taking: boolean }];
    if (!taking) throw conflict('This task is no longer taking applications.');
    return row;
  }

  private async employerIdOf(userId: string): Promise<string> {
    const [row] = (await this.dataSource.query(
      `SELECT e.id FROM employer_profiles e JOIN users u ON u.id = e.user_id
       WHERE e.user_id = $1 AND u.status = 'ACTIVE'`,
      [userId],
    )) as { id: string }[];
    if (!row) {
      throw new ApiException(
        HttpStatus.FORBIDDEN,
        ErrorCode.FORBIDDEN,
        'Only approved employers can do this.',
      );
    }
    return row.id;
  }

  /** A trainee whose profile is public (the only ones employers can invite). */
  private async publicTrainee(slug: string) {
    const [row] = (await this.dataSource.query(
      `SELECT p.id, p.full_name, u.email FROM trainee_profiles p JOIN users u ON u.id = p.user_id
       WHERE p.slug = $1 AND p.show_publicly AND u.status = 'ACTIVE'`,
      [slug],
    )) as { id: string; full_name: string; email: string | null }[];
    if (!row) throw notFound();
    return { id: row.id, fullName: row.full_name, email: row.email };
  }

  private async notifyApplied(
    task: { id: string; title: string; contact_person: string; email: string },
    applicantName: string,
    input: ApplyForTaskInput,
  ) {
    await this.trySend(
      task.email,
      newApplicationEmail(
        { title: task.title },
        {
          name: applicantName,
          proposedPriceRwf: input.proposedPriceRwf,
          deliveryDays: input.deliveryDays,
        },
        task.contact_person,
        `${this.web()}/employer/jobs/${task.id}/applicants`,
      ),
    );
  }

  private web() {
    return this.config.get('WEB_ORIGIN', { infer: true });
  }

  private async trySend(to: string, message: Parameters<MailerService['send']>[1]) {
    try {
      await this.mailer.send(to, message);
    } catch {
      this.logger.warn(`Email "${message.subject}" was not sent.`);
    }
  }
}

function toMyApplication(application: Application): MyApplication {
  return {
    id: application.id,
    status: application.status,
    coverMessage: application.coverMessage,
    proposedPriceRwf: application.proposedPriceRwf,
    deliveryDays: application.deliveryDays,
    appliedAt: application.appliedAt.toISOString(),
  };
}

/** What cancelling a task in this status does (E2), or null when it can't be. */
export function cancelKind(status: TaskStatus): MyJob['cancel'] {
  if (status === TaskStatus.PENDING_PAYMENT) return 'DISCARD';
  if (status === TaskStatus.PENDING_APPROVAL) return 'REFUND';
  if (status === TaskStatus.OPEN) return 'NO_REFUND';
  return null;
}

/** "3 Jan 2027" for a YYYY-MM-DD date. */
export function longDate(isoDate: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${isoDate}T12:00:00Z`));
}
