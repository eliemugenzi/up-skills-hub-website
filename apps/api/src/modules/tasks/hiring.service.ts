import { CAN_DISPUTE_SQL } from '../disputes/dispute-view';
import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  type Applicant,
  type applicantsQuerySchema,
  ApplicantSort,
  ApplicantsTab,
  type ApplicantTask,
  APPLICANT_PORTFOLIO_MAX,
  ApplicationStatus,
  ErrorCode,
  type HireApplicantInput,
  type HiredSummary,
  type MemberKind,
  type ReviewApplicationInput,
  type SkillCategory,
  type SkillLevel,
  type TaskApplicantsResponse,
  TaskStatus,
  TraineeApplicationStatus,
  TraineeJobsTab,
  type traineeJobsQuerySchema,
  type TraineeJobsResponse,
  TRAINEE_JOBS_PAGE_SIZE,
  type District,
  MessageEvent,
  RATING_WINDOW_DAYS,
} from '@up-skills-hub/shared';
import { DataSource, type EntityManager } from 'typeorm';
import { type z } from 'zod';
import { ApiException } from '../../common/exceptions/api.exception';
import { type Env } from '../../config/env';
import { AuditService } from '../audit/audit.service';
import { logoUrl } from '../employers/company-profile.service';
import { MailerService } from '../mailer/mailer.service';
import { MessagesService } from '../messages/messages.service';
import { hiredEmail, taskFilledEmail, workMarkedDoneEmail } from '../mailer/templates';
import { StorageService } from '../storage/storage.service';
import { TALENT_FILE_NAME } from '../trainees/trainee-profile.service';
import { Application } from './application.entity';
import { EMPLOYER_RATING, employerRating, KIGALI_TODAY, longDate } from './jobs.service';
import { Task } from './task.entity';
import { assertTransition } from './task-status';

type ApplicantsQuery = z.output<typeof applicantsQuerySchema>;
type TraineeJobsQuery = z.output<typeof traineeJobsQuerySchema>;

/** Where an employer loads the photo or project images of someone who applied to them. */
export const applicantFileUrl = (name: string) => `/api/employer/applicant-files/${name}`;

const notFound = (what = 'Task') =>
  new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, `${what} not found.`);
const conflict = (message: string) =>
  new ApiException(HttpStatus.CONFLICT, ErrorCode.CONFLICT, message);

/** Applications the employer can still act on. */
const REVIEWABLE: ApplicationStatus[] = [
  ApplicationStatus.PENDING,
  ApplicationStatus.SHORTLISTED,
  ApplicationStatus.DECLINED,
];

/** A pending or shortlisted application, as the trainee sees it, by task status. */
export function traineeStatus(
  application: ApplicationStatus,
  task: TaskStatus,
): TraineeApplicationStatus {
  switch (application) {
    case ApplicationStatus.WITHDRAWN:
      return TraineeApplicationStatus.WITHDRAWN;
    case ApplicationStatus.SELECTED:
      return TraineeApplicationStatus.HIRED;
    case ApplicationStatus.NOT_SELECTED:
    case ApplicationStatus.DECLINED:
      return TraineeApplicationStatus.NOT_SELECTED;
    default:
      if (task === TaskStatus.CANCELLED) return TraineeApplicationStatus.TASK_CANCELLED;
      if (task === TaskStatus.EXPIRED) return TraineeApplicationStatus.TASK_CLOSED;
      // Hired someone else while this one was pending (kept as NOT_SELECTED at hire).
      if (task !== TaskStatus.OPEN) return TraineeApplicationStatus.NOT_SELECTED;
      return TraineeApplicationStatus.PENDING;
  }
}

/**
 * Phase 4, PR 1: E3 Applicants (FR-EMP-03, FR-HIR-01) and T3 My jobs
 * (FR-TRN-04, FR-TRN-05), with "mark work as done" (FR-HIR-04).
 */
@Injectable()
export class HiringService {
  private readonly logger = new Logger(HiringService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
    private readonly mailer: MailerService,
    private readonly storage: StorageService,
    private readonly config: ConfigService<Env, true>,
    private readonly messages: MessagesService,
  ) {}

  // E3

  async applicants(
    userId: string,
    taskId: string,
    query: ApplicantsQuery,
  ): Promise<TaskApplicantsResponse> {
    const employerId = await this.employerIdOf(userId);
    const [task] = (await this.dataSource.query(
      `SELECT t.id, t.title, t.status, t.budget_rwf, t.deadline_on::text AS deadline_on, t.approved_at
       FROM tasks t WHERE t.id = $1 AND t.employer_profile_id = $2`,
      [taskId, employerId],
    )) as {
      id: string;
      title: string;
      status: TaskStatus;
      budget_rwf: number;
      deadline_on: string | null;
      approved_at: Date | null;
    }[];
    if (!task?.approved_at) throw notFound();

    const rows = (await this.dataSource.query(
      `SELECT a.id, a.status, a.cover_message, a.proposed_price_rwf, a.delivery_days, a.applied_at,
              p.id AS profile_id, p.full_name, p.kind, p.photo_url, p.headline, p.district,
              CASE WHEN p.show_publicly AND p.slug IS NOT NULL AND p.photo_url IS NOT NULL
                   THEN p.slug END AS slug,
              (SELECT count(*)::int FROM applications x JOIN tasks xt ON xt.id = x.task_id
               WHERE x.trainee_profile_id = p.id AND x.status = 'SELECTED'
                 AND xt.status = 'COMPLETED') AS completed_tasks,
              (SELECT round(avg(r.stars)::numeric, 1)::float FROM ratings r
               WHERE r.ratee_user_id = p.user_id AND NOT r.hidden) AS rating_average,
              (SELECT count(*)::int FROM ratings r
               WHERE r.ratee_user_id = p.user_id AND NOT r.hidden) AS rating_count
       FROM applications a JOIN trainee_profiles p ON p.id = a.trainee_profile_id
       WHERE a.task_id = $1 AND a.status <> 'WITHDRAWN'`,
      [taskId],
    )) as {
      id: string;
      status: ApplicationStatus;
      cover_message: string;
      proposed_price_rwf: number | null;
      delivery_days: number | null;
      applied_at: Date;
      profile_id: string;
      full_name: string;
      kind: MemberKind;
      photo_url: string | null;
      headline: string | null;
      district: District | null;
      slug: string | null;
      completed_tasks: number;
      rating_average: number | null;
      rating_count: number;
    }[];

    const counts: Record<ApplicantsTab, number> = {
      ALL: rows.length,
      SHORTLISTED: rows.filter((row) => row.status === ApplicationStatus.SHORTLISTED).length,
      DECLINED: rows.filter((row) => row.status === ApplicationStatus.DECLINED).length,
    };
    const inTab = rows.filter((row) =>
      query.tab === ApplicantsTab.SHORTLISTED
        ? row.status === ApplicationStatus.SHORTLISTED
        : query.tab === ApplicantsTab.DECLINED
          ? row.status === ApplicationStatus.DECLINED
          : true,
    );
    const newest = (a: (typeof rows)[number], b: (typeof rows)[number]) =>
      b.applied_at.getTime() - a.applied_at.getTime();
    // Unrated applicants sort after rated ones, then by tasks completed.
    inTab.sort((a, b) => {
      if (query.sort === ApplicantSort.PRICE) {
        const pa = a.proposed_price_rwf ?? task.budget_rwf;
        const pb = b.proposed_price_rwf ?? task.budget_rwf;
        return pa - pb || newest(a, b);
      }
      if (query.sort === ApplicantSort.RATING) {
        return (
          (b.rating_average ?? 0) - (a.rating_average ?? 0) ||
          b.completed_tasks - a.completed_tasks ||
          newest(a, b)
        );
      }
      return newest(a, b);
    });

    const profileIds = inTab.map((row) => row.profile_id);
    const [skills, portfolio, hired] = await Promise.all([
      this.skillsOf(profileIds),
      this.portfolioOf(profileIds),
      this.hiredSummary(taskId),
    ]);
    return {
      task: {
        id: task.id,
        title: task.title,
        status: task.status,
        budgetRwf: task.budget_rwf,
        deadlineOn: task.deadline_on,
        applicantCount: rows.length,
        canHire: task.status === TaskStatus.OPEN,
        hired,
      },
      applicants: inTab.map((row): Applicant => ({
        id: row.id,
        status: row.status,
        coverMessage: row.cover_message,
        proposedPriceRwf: row.proposed_price_rwf,
        deliveryDays: row.delivery_days,
        appliedAt: row.applied_at.toISOString(),
        trainee: {
          fullName: row.full_name,
          kind: row.kind,
          photoUrl: row.photo_url ? applicantFileUrl(row.photo_url) : null,
          headline: row.headline,
          district: row.district,
          slug: row.slug,
          rating:
            row.rating_average !== null
              ? { average: row.rating_average, count: row.rating_count }
              : null,
          completedTasks: row.completed_tasks,
          skills: skills.get(row.profile_id) ?? [],
          portfolio: portfolio.get(row.profile_id) ?? [],
        },
      })),
      counts,
    };
  }

  /** Shortlist, decline or restore an application while the task is open (FR-EMP-03). */
  async review(
    userId: string,
    applicationId: string,
    input: ReviewApplicationInput,
  ): Promise<{ id: string; status: ApplicationStatus }> {
    const employerId = await this.employerIdOf(userId);
    return this.dataSource.transaction(async (manager) => {
      const application = await this.ownApplication(manager, employerId, applicationId);
      if (!REVIEWABLE.includes(application.status)) {
        throw conflict('This application can no longer be changed.');
      }
      const task = await manager.getRepository(Task).findOneByOrFail({ id: application.taskId });
      if (task.status !== TaskStatus.OPEN) {
        throw conflict('Applicants can only be reviewed while the task is open.');
      }
      if (application.status !== input.status) {
        application.status = input.status;
        application.decidedAt = input.status === ApplicationStatus.PENDING ? null : new Date();
        await manager.save(application);
      }
      return { id: application.id, status: application.status };
    });
  }

  /**
   * FR-HIR-01: hire one applicant. The task goes IN_PROGRESS with the agreed
   * budget and due date; every other applicant becomes NOT_SELECTED and is
   * told the task is filled.
   */
  async hire(
    userId: string,
    applicationId: string,
    input: HireApplicantInput,
  ): Promise<HiredSummary> {
    const employerId = await this.employerIdOf(userId);
    const outcome = await this.dataSource.transaction(async (manager) => {
      const found = await this.ownApplication(manager, employerId, applicationId);
      const task = await manager.getRepository(Task).findOne({
        where: { id: found.taskId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!task) throw notFound();
      if (task.status !== TaskStatus.OPEN) {
        throw conflict('Someone can only be hired while the task is open.');
      }
      assertTransition(task.status, TaskStatus.IN_PROGRESS);
      // Re-read under the task lock: the trainee may have withdrawn meanwhile.
      const application = await manager.getRepository(Application).findOneByOrFail({
        id: applicationId,
      });
      const hireable: ApplicationStatus[] = [
        ApplicationStatus.PENDING,
        ApplicationStatus.SHORTLISTED,
      ];
      if (!hireable.includes(application.status)) {
        throw conflict(
          application.status === ApplicationStatus.DECLINED
            ? 'Move this applicant back from Declined before hiring them.'
            : 'This applicant can no longer be hired.',
        );
      }
      const [trainee] = (await manager.query(
        `SELECT p.full_name, p.user_id, u.email, u.status FROM trainee_profiles p JOIN users u ON u.id = p.user_id
         WHERE p.id = $1`,
        [application.traineeProfileId],
      )) as { full_name: string; user_id: string; email: string | null; status: string }[];
      if (trainee?.status !== 'ACTIVE') throw conflict('This applicant can no longer be hired.');

      const now = new Date();
      const [{ due_on }] = (await manager.query(
        `SELECT (${KIGALI_TODAY} + $1::int)::text AS due_on`,
        [input.deliveryDays],
      )) as [{ due_on: string }];
      application.status = ApplicationStatus.SELECTED;
      application.decidedAt = now;
      await manager.save(application);
      const others = (await manager.query(
        `UPDATE applications a SET status = 'NOT_SELECTED', decided_at = now(), updated_at = now()
         FROM trainee_profiles p JOIN users u ON u.id = p.user_id
         WHERE a.trainee_profile_id = p.id AND a.task_id = $1 AND a.id <> $2
           AND a.status IN ('PENDING', 'SHORTLISTED', 'DECLINED')
         RETURNING p.full_name, u.email`,
        [task.id, application.id],
      )) as [{ full_name: string; email: string | null }[], number];
      await manager.update(
        Task,
        { id: task.id },
        {
          status: TaskStatus.IN_PROGRESS,
          agreedBudgetRwf: input.agreedBudgetRwf,
          hiredAt: now,
          dueOn: due_on,
        },
      );
      await this.audit.record(
        {
          actorId: userId,
          action: 'task.hire',
          entity: 'task',
          entityId: task.id,
          metadata: {
            applicationId: application.id,
            agreedBudgetRwf: input.agreedBudgetRwf,
            deliveryDays: input.deliveryDays,
          },
        },
        manager,
      );
      const [employer] = (await manager.query(`SELECT name FROM employer_profiles WHERE id = $1`, [
        employerId,
      ])) as [{ name: string }];
      // FR-HIR-02: the private thread opens with the hire.
      const publish = await this.messages.openThread(manager, task.id, userId, trainee.user_id);
      return {
        publish,
        summary: {
          applicationId: application.id,
          fullName: trainee.full_name,
          agreedBudgetRwf: input.agreedBudgetRwf,
          hiredAt: now.toISOString(),
          dueOn: due_on,
          doneMarkedAt: null,
        },
        title: task.title,
        employerName: employer.name,
        trainee,
        others: others[0],
      };
    });

    outcome.publish();
    const web = this.web();
    if (outcome.trainee.email) {
      await this.trySend(
        outcome.trainee.email,
        hiredEmail(
          {
            title: outcome.title,
            agreedBudgetRwf: outcome.summary.agreedBudgetRwf,
            due: longDate(outcome.summary.dueOn),
          },
          outcome.employerName,
          outcome.trainee.full_name,
          `${web}/trainee/jobs?tab=active`,
        ),
      );
    }
    for (const other of outcome.others) {
      if (!other.email) continue;
      await this.trySend(
        other.email,
        taskFilledEmail({ title: outcome.title }, other.full_name, `${web}/jobs`),
      );
    }
    return outcome.summary;
  }

  /** The employer's open and in-progress tasks with applicants (sidebar "Applicants"). */
  async applicantTasks(userId: string): Promise<ApplicantTask[]> {
    const employerId = await this.employerIdOf(userId);
    const rows = (await this.dataSource.query(
      `SELECT t.id, t.title, t.status, t.deadline_on::text AS deadline_on,
              count(a.id) FILTER (WHERE a.status <> 'WITHDRAWN')::int AS applicant_count,
              count(a.id) FILTER (WHERE t.status = 'OPEN' AND a.status IN ('PENDING', 'SHORTLISTED'))::int AS to_review,
              max(p.full_name) FILTER (WHERE a.status = 'SELECTED') AS hired_name
       FROM tasks t LEFT JOIN applications a ON a.task_id = t.id
       LEFT JOIN trainee_profiles p ON p.id = a.trainee_profile_id
       WHERE t.employer_profile_id = $1 AND t.status IN ('OPEN', 'IN_PROGRESS', 'DISPUTED')
       GROUP BY t.id
       ORDER BY (t.status = 'OPEN') DESC, t.approved_at DESC`,
      [employerId],
    )) as {
      id: string;
      title: string;
      status: TaskStatus;
      deadline_on: string | null;
      applicant_count: number;
      to_review: number;
      hired_name: string | null;
    }[];
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      status: row.status,
      deadlineOn: row.deadline_on,
      applicantCount: row.applicant_count,
      toReview: row.to_review,
      hiredName: row.hired_name,
    }));
  }

  /** The sidebar badge: applications waiting on the employer's open tasks. */
  async newApplicantCount(userId: string): Promise<number> {
    const [row] = (await this.dataSource.query(
      `SELECT count(*)::int AS count FROM applications a
       JOIN tasks t ON t.id = a.task_id JOIN employer_profiles e ON e.id = t.employer_profile_id
       WHERE e.user_id = $1 AND t.status = 'OPEN' AND a.status = 'PENDING'`,
      [userId],
    )) as [{ count: number }];
    return row.count;
  }

  /** A photo or project image of someone who applied to one of this employer's tasks. */
  async applicantFile(userId: string, name: string) {
    if (!TALENT_FILE_NAME.test(name)) return null;
    const [found] = (await this.dataSource.query(
      `SELECT 1 FROM applications a
       JOIN tasks t ON t.id = a.task_id JOIN employer_profiles e ON e.id = t.employer_profile_id
       JOIN trainee_profiles p ON p.id = a.trainee_profile_id
       WHERE e.user_id = $1 AND a.status <> 'WITHDRAWN'
         AND (p.photo_url = $2 OR EXISTS (
           SELECT 1 FROM portfolio_projects pp
           WHERE pp.trainee_profile_id = p.id AND $2 = ANY(pp.image_urls)))
       LIMIT 1`,
      [userId, name],
    )) as unknown[];
    return found ? this.storage.get(`talent/${name}`) : null;
  }

  // T3

  async traineeJobs(userId: string, query: TraineeJobsQuery): Promise<TraineeJobsResponse> {
    const profileId = await this.traineeIdOf(userId);
    const [counts] = (await this.dataSource.query(
      `SELECT count(*)::int AS applied,
              count(*) FILTER (WHERE a.status = 'SELECTED' AND t.status IN ('IN_PROGRESS', 'DISPUTED'))::int AS active,
              count(*) FILTER (WHERE a.status = 'SELECTED' AND t.status = 'COMPLETED')::int AS completed
       FROM applications a JOIN tasks t ON t.id = a.task_id WHERE a.trainee_profile_id = $1`,
      [profileId],
    )) as [{ applied: number; active: number; completed: number }];
    const result: TraineeJobsResponse = {
      counts: { APPLIED: counts.applied, ACTIVE: counts.active, COMPLETED: counts.completed },
      page: 1,
      pageSize: TRAINEE_JOBS_PAGE_SIZE,
      applied: [],
      active: [],
      completed: [],
    };
    const total =
      query.tab === TraineeJobsTab.APPLIED
        ? counts.applied
        : query.tab === TraineeJobsTab.ACTIVE
          ? counts.active
          : counts.completed;
    const page = Math.min(query.page, Math.max(1, Math.ceil(total / TRAINEE_JOBS_PAGE_SIZE)));
    result.page = page;
    const limit = `LIMIT ${TRAINEE_JOBS_PAGE_SIZE} OFFSET ${(page - 1) * TRAINEE_JOBS_PAGE_SIZE}`;
    const from = `FROM applications a JOIN tasks t ON t.id = a.task_id
                  JOIN employer_profiles e ON e.id = t.employer_profile_id
                  WHERE a.trainee_profile_id = $1`;

    if (query.tab === TraineeJobsTab.APPLIED) {
      const rows = (await this.dataSource.query(
        `SELECT t.id, t.title, e.name, t.budget_rwf, t.status AS task_status, a.status, a.applied_at
         ${from} ORDER BY a.applied_at DESC, t.id ${limit}`,
        [profileId],
      )) as {
        id: string;
        title: string;
        name: string;
        budget_rwf: number;
        task_status: TaskStatus;
        status: ApplicationStatus;
        applied_at: Date;
      }[];
      result.applied = rows.map((row) => {
        const status = traineeStatus(row.status, row.task_status);
        return {
          taskId: row.id,
          title: row.title,
          employerName: row.name,
          budgetRwf: row.budget_rwf,
          appliedAt: row.applied_at.toISOString(),
          status,
          canWithdraw: status === TraineeApplicationStatus.PENDING,
        };
      });
    } else if (query.tab === TraineeJobsTab.ACTIVE) {
      const rows = (await this.dataSource.query(
        `SELECT t.id, t.title, e.name, e.logo_url, ${EMPLOYER_RATING}, t.status, t.agreed_budget_rwf,
                t.due_on::text AS due_on, (t.due_on - ${KIGALI_TODAY}) AS days_left, t.done_marked_at
         ${from} AND a.status = 'SELECTED' AND t.status IN ('IN_PROGRESS', 'DISPUTED')
         ORDER BY t.due_on ASC, t.id ${limit}`,
        [profileId],
      )) as {
        id: string;
        title: string;
        name: string;
        logo_url: string | null;
        employer_rating: number | null;
        employer_rating_count: number;
        status: TaskStatus;
        agreed_budget_rwf: number;
        due_on: string;
        days_left: number;
        done_marked_at: Date | null;
      }[];
      result.active = rows.map((row) => ({
        taskId: row.id,
        title: row.title,
        employer: { name: row.name, logoUrl: logoUrl(row.logo_url), rating: employerRating(row) },
        status: row.status,
        agreedBudgetRwf: row.agreed_budget_rwf,
        dueOn: row.due_on,
        daysLeft: Number(row.days_left),
        doneMarkedAt: row.done_marked_at?.toISOString() ?? null,
        canDispute: row.status === TaskStatus.IN_PROGRESS,
      }));
    } else {
      const rows = (await this.dataSource.query(
        `SELECT t.id, t.title, e.name, t.agreed_budget_rwf, coalesce(t.completed_at, t.updated_at) AS completed_at,
                dp.amount_rwf, dp.method, dp.paid_on::text AS paid_on, dp.confirmed_at,
                r.stars AS my_stars,
                (r.id IS NULL AND t.completed_at > now() - interval '${RATING_WINDOW_DAYS} days') AS can_rate,
                ${CAN_DISPUTE_SQL} AS can_dispute
         FROM applications a JOIN tasks t ON t.id = a.task_id
         JOIN employer_profiles e ON e.id = t.employer_profile_id
         LEFT JOIN direct_payments dp ON dp.task_id = t.id
         LEFT JOIN ratings r ON r.task_id = t.id AND r.direction = 'TRAINEE_TO_EMPLOYER'
         WHERE a.trainee_profile_id = $1 AND a.status = 'SELECTED' AND t.status = 'COMPLETED'
         ORDER BY t.completed_at DESC NULLS LAST, t.id ${limit}`,
        [profileId],
      )) as {
        id: string;
        title: string;
        name: string;
        agreed_budget_rwf: number;
        completed_at: Date;
        amount_rwf: number | null;
        method: string | null;
        paid_on: string | null;
        confirmed_at: Date | null;
        my_stars: number | null;
        can_rate: boolean;
        can_dispute: boolean;
      }[];
      result.completed = rows.map((row) => ({
        taskId: row.id,
        title: row.title,
        employerName: row.name,
        agreedBudgetRwf: row.agreed_budget_rwf,
        completedAt: row.completed_at.toISOString(),
        payment:
          row.amount_rwf !== null && row.method && row.paid_on
            ? {
                amountRwf: row.amount_rwf,
                method: row.method,
                paidOn: row.paid_on,
                confirmedAt: row.confirmed_at?.toISOString() ?? null,
              }
            : null,
        myStars: row.my_stars,
        canRate: row.can_rate,
        canDispute: row.can_dispute,
      }));
    }
    return result;
  }

  /** FR-HIR-04: the hired trainee says the work is done; the employer is told to confirm. */
  async markDone(userId: string, taskId: string): Promise<{ doneMarkedAt: string }> {
    const profileId = await this.traineeIdOf(userId);
    const outcome = await this.dataSource.transaction(async (manager) => {
      const task = await manager.getRepository(Task).findOne({
        where: { id: taskId },
        lock: { mode: 'pessimistic_write' },
      });
      const hired = task
        ? await manager.getRepository(Application).existsBy({
            taskId,
            traineeProfileId: profileId,
            status: ApplicationStatus.SELECTED,
          })
        : false;
      if (!task || !hired) throw notFound();
      if (task.status !== TaskStatus.IN_PROGRESS) {
        throw conflict('Only work in progress can be marked as done.');
      }
      if (task.doneMarkedAt) {
        return { doneMarkedAt: task.doneMarkedAt, notify: null, publish: () => undefined };
      }
      const now = new Date();
      await manager.update(Task, { id: task.id }, { doneMarkedAt: now, doneMarkedBy: userId });
      await this.audit.record(
        { actorId: userId, action: 'task.mark_done', entity: 'task', entityId: task.id },
        manager,
      );
      const [row] = (await manager.query(
        `SELECT e.contact_person, u.email, p.full_name AS trainee_name
         FROM employer_profiles e JOIN users u ON u.id = e.user_id, trainee_profiles p
         WHERE e.id = $1 AND p.id = $2`,
        [task.employerProfileId, profileId],
      )) as [{ contact_person: string; email: string; trainee_name: string }];
      const publish = await this.messages.postTaskEvent(manager, task.id, MessageEvent.MARKED_DONE);
      return { doneMarkedAt: now, notify: { ...row, title: task.title }, publish };
    });
    outcome.publish();
    if (outcome.notify) {
      await this.trySend(
        outcome.notify.email,
        workMarkedDoneEmail(
          { title: outcome.notify.title },
          outcome.notify.trainee_name,
          outcome.notify.contact_person,
          `${this.web()}/employer/jobs/${taskId}/applicants`,
        ),
      );
    }
    return { doneMarkedAt: outcome.doneMarkedAt.toISOString() };
  }

  // Helpers

  private async hiredSummary(taskId: string): Promise<HiredSummary | null> {
    const [row] = (await this.dataSource.query(
      `SELECT a.id, p.full_name, t.agreed_budget_rwf, t.hired_at, t.due_on::text AS due_on, t.done_marked_at
       FROM applications a JOIN tasks t ON t.id = a.task_id
       JOIN trainee_profiles p ON p.id = a.trainee_profile_id
       WHERE a.task_id = $1 AND a.status = 'SELECTED'`,
      [taskId],
    )) as {
      id: string;
      full_name: string;
      agreed_budget_rwf: number;
      hired_at: Date;
      due_on: string;
      done_marked_at: Date | null;
    }[];
    if (!row) return null;
    return {
      applicationId: row.id,
      fullName: row.full_name,
      agreedBudgetRwf: row.agreed_budget_rwf,
      hiredAt: row.hired_at.toISOString(),
      dueOn: row.due_on,
      doneMarkedAt: row.done_marked_at?.toISOString() ?? null,
    };
  }

  private async ownApplication(manager: EntityManager, employerId: string, id: string) {
    const application = await manager
      .getRepository(Application)
      .createQueryBuilder('a')
      .innerJoin(Task, 't', 't.id = a.task_id')
      .where('a.id = :id AND t.employer_profile_id = :employerId', { id, employerId })
      .setLock('pessimistic_write', undefined, ['a'])
      .getOne();
    if (!application || application.status === ApplicationStatus.WITHDRAWN) {
      throw notFound('Application');
    }
    return application;
  }

  private async skillsOf(profileIds: string[]) {
    const map = new Map<
      string,
      { id: string; name: string; category: SkillCategory; level: SkillLevel }[]
    >();
    if (!profileIds.length) return map;
    const rows = (await this.dataSource.query(
      `SELECT ts.trainee_profile_id, s.id, s.name, s.category, ts.level
       FROM trainee_skills ts JOIN skills s ON s.id = ts.skill_id AND s.visible
       WHERE ts.trainee_profile_id = ANY($1::uuid[]) ORDER BY ts.sort_order`,
      [profileIds],
    )) as {
      trainee_profile_id: string;
      id: string;
      name: string;
      category: SkillCategory;
      level: SkillLevel;
    }[];
    for (const row of rows) {
      const list = map.get(row.trainee_profile_id) ?? [];
      list.push({ id: row.id, name: row.name, category: row.category, level: row.level });
      map.set(row.trainee_profile_id, list);
    }
    return map;
  }

  private async portfolioOf(profileIds: string[]) {
    const map = new Map<string, { title: string; imageUrl: string | null }[]>();
    if (!profileIds.length) return map;
    const rows = (await this.dataSource.query(
      `SELECT trainee_profile_id, title, image_urls[1] AS image FROM (
         SELECT pp.*, row_number() OVER (PARTITION BY pp.trainee_profile_id ORDER BY pp.sort_order) AS n
         FROM portfolio_projects pp WHERE pp.trainee_profile_id = ANY($1::uuid[])) x
       WHERE n <= ${APPLICANT_PORTFOLIO_MAX} ORDER BY trainee_profile_id, n`,
      [profileIds],
    )) as { trainee_profile_id: string; title: string; image: string | null }[];
    for (const row of rows) {
      const list = map.get(row.trainee_profile_id) ?? [];
      list.push({ title: row.title, imageUrl: row.image ? applicantFileUrl(row.image) : null });
      map.set(row.trainee_profile_id, list);
    }
    return map;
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

  private async traineeIdOf(userId: string): Promise<string> {
    const [row] = (await this.dataSource.query(
      `SELECT p.id FROM trainee_profiles p JOIN users u ON u.id = p.user_id
       WHERE p.user_id = $1 AND u.status = 'ACTIVE'`,
      [userId],
    )) as { id: string }[];
    if (!row) throw notFound('Profile');
    return row.id;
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
