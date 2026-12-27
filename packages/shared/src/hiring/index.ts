import { z } from 'zod';
import { MemberKind } from '../auth/index.js';
import { ApplicationStatus, TaskStatus } from '../enums/index.js';
import { jobEmployerSchema } from '../jobs/index.js';
import { districtSchema, talentRatingSchema, traineeSkillSchema } from '../talent/index.js';

/*
 * Phase 4, PR 1: the employer reviews applicants and hires one (E3,
 * FR-EMP-03, FR-HIR-01); the trainee follows their applications and active
 * tasks (T3, FR-TRN-04, FR-TRN-05) and marks the work done (FR-HIR-04).
 */

// E3 Applicants

export const ApplicantsTab = {
  ALL: 'ALL',
  SHORTLISTED: 'SHORTLISTED',
  DECLINED: 'DECLINED',
} as const;
export type ApplicantsTab = (typeof ApplicantsTab)[keyof typeof ApplicantsTab];
export const APPLICANTS_TABS = Object.values(ApplicantsTab);

export const ApplicantSort = {
  RATING: 'RATING',
  PRICE: 'PRICE',
  NEWEST: 'NEWEST',
} as const;
export type ApplicantSort = (typeof ApplicantSort)[keyof typeof ApplicantSort];
export const APPLICANT_SORTS = Object.values(ApplicantSort);

export const applicantsQuerySchema = z.object({
  tab: z.enum(ApplicantsTab).default(ApplicantsTab.ALL),
  sort: z.enum(ApplicantSort).default(ApplicantSort.RATING),
});
export type ApplicantsQuery = z.input<typeof applicantsQuerySchema>;

/** Portfolio projects shown in the applicant panel. */
export const APPLICANT_PORTFOLIO_MAX = 3;

/** One application as the employer sees it. Never the trainee's phone or email (FR-PRF-02). */
export const applicantSchema = z.object({
  id: z.uuid(),
  status: z.enum(ApplicationStatus),
  coverMessage: z.string(),
  proposedPriceRwf: z.number().int().nullable(),
  deliveryDays: z.number().int().nullable(),
  appliedAt: z.iso.datetime(),
  trainee: z.object({
    fullName: z.string(),
    kind: z.enum(MemberKind),
    photoUrl: z.string().nullable(),
    headline: z.string().nullable(),
    district: districtSchema.nullable(),
    /** The public profile, when the trainee made it public. */
    slug: z.string().nullable(),
    rating: talentRatingSchema,
    completedTasks: z.number().int(),
    skills: z.array(traineeSkillSchema),
    portfolio: z.array(z.object({ title: z.string(), imageUrl: z.string().nullable() })),
  }),
});
export type Applicant = z.infer<typeof applicantSchema>;

export const hiredSummarySchema = z.object({
  applicationId: z.uuid(),
  fullName: z.string(),
  agreedBudgetRwf: z.number().int(),
  hiredAt: z.iso.datetime(),
  /** The work is due at the end of this day (Kigali). */
  dueOn: z.iso.date(),
  /** When either side said the work is done; the employer then confirms (Phase 4, PR 3). */
  doneMarkedAt: z.iso.datetime().nullable(),
});
export type HiredSummary = z.infer<typeof hiredSummarySchema>;

export const taskApplicantsResponseSchema = z.object({
  task: z.object({
    id: z.uuid(),
    title: z.string(),
    status: z.enum(TaskStatus),
    budgetRwf: z.number().int(),
    deadlineOn: z.iso.date().nullable(),
    /** Applications that are not withdrawn. */
    applicantCount: z.number().int(),
    /** Applicants can be shortlisted, declined and hired. */
    canHire: z.boolean(),
    hired: hiredSummarySchema.nullable(),
  }),
  applicants: z.array(applicantSchema),
  counts: z.record(z.enum(ApplicantsTab), z.number().int()),
});
export type TaskApplicantsResponse = z.infer<typeof taskApplicantsResponseSchema>;

/** Shortlist, decline, or put back to pending (FR-EMP-03). */
export const reviewApplicationSchema = z.object({
  status: z.enum([
    ApplicationStatus.PENDING,
    ApplicationStatus.SHORTLISTED,
    ApplicationStatus.DECLINED,
  ]),
});
export type ReviewApplicationInput = z.infer<typeof reviewApplicationSchema>;

export const reviewApplicationResponseSchema = z.object({
  application: z.object({ id: z.uuid(), status: z.enum(ApplicationStatus) }),
});

/** E3 hire dialog (FR-HIR-01). The budget may differ from the posted one. */
export const hireApplicantSchema = z.object({
  agreedBudgetRwf: z
    .number('Enter a whole number of RWF.')
    .int('Enter a whole number of RWF.')
    .min(1_000, 'Agree at least 1,000 RWF.')
    .max(100_000_000, 'Agree at most 100,000,000 RWF.'),
  deliveryDays: z
    .number('Enter a number of days.')
    .int('Enter a whole number of days.')
    .min(1, 'Enter at least 1 day.')
    .max(365, 'Enter at most 365 days.'),
});
export type HireApplicantInput = z.infer<typeof hireApplicantSchema>;

export const hireApplicantResponseSchema = z.object({ hired: hiredSummarySchema });

/** The employer's sidebar badge: applications waiting on open tasks. */
export const employerNavCountsResponseSchema = z.object({ newApplicants: z.number().int() });

// E2 / sidebar: the tasks that have applicants to review

export const applicantTaskSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  status: z.enum(TaskStatus),
  deadlineOn: z.iso.date().nullable(),
  applicantCount: z.number().int(),
  /** Pending or shortlisted, on a task that still takes a hire. */
  toReview: z.number().int(),
  hiredName: z.string().nullable(),
});
export type ApplicantTask = z.infer<typeof applicantTaskSchema>;
export const applicantTasksResponseSchema = z.object({ tasks: z.array(applicantTaskSchema) });

// T3 My jobs (trainee and intern)

export const TraineeJobsTab = {
  APPLIED: 'APPLIED',
  ACTIVE: 'ACTIVE',
  COMPLETED: 'COMPLETED',
} as const;
export type TraineeJobsTab = (typeof TraineeJobsTab)[keyof typeof TraineeJobsTab];
export const TRAINEE_JOBS_TABS = Object.values(TraineeJobsTab);

/**
 * An application as the trainee sees it (FR-TRN-04). Shortlisting stays the
 * employer's note: it shows as Pending. A decline shows as Not selected.
 */
export const TraineeApplicationStatus = {
  PENDING: 'PENDING',
  HIRED: 'HIRED',
  NOT_SELECTED: 'NOT_SELECTED',
  WITHDRAWN: 'WITHDRAWN',
  TASK_CANCELLED: 'TASK_CANCELLED',
  /** The deadline passed with nobody hired. */
  TASK_CLOSED: 'TASK_CLOSED',
} as const;
export type TraineeApplicationStatus =
  (typeof TraineeApplicationStatus)[keyof typeof TraineeApplicationStatus];

export const TRAINEE_JOBS_PAGE_SIZE = 20;

export const traineeJobsQuerySchema = z.object({
  tab: z.enum(TraineeJobsTab).default(TraineeJobsTab.APPLIED),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
export type TraineeJobsQuery = z.input<typeof traineeJobsQuerySchema>;

export const traineeAppliedJobSchema = z.object({
  taskId: z.uuid(),
  title: z.string(),
  employerName: z.string(),
  budgetRwf: z.number().int(),
  appliedAt: z.iso.datetime(),
  status: z.enum(TraineeApplicationStatus),
  canWithdraw: z.boolean(),
});
export type TraineeAppliedJob = z.infer<typeof traineeAppliedJobSchema>;

export const traineeActiveJobSchema = z.object({
  taskId: z.uuid(),
  title: z.string(),
  employer: jobEmployerSchema,
  status: z.enum(TaskStatus),
  agreedBudgetRwf: z.number().int(),
  dueOn: z.iso.date(),
  /** Days until the due date, counting today; negative when overdue. */
  daysLeft: z.number().int(),
  doneMarkedAt: z.iso.datetime().nullable(),
  canDispute: z.boolean(),
});
export type TraineeActiveJob = z.infer<typeof traineeActiveJobSchema>;

export const traineeCompletedJobSchema = z.object({
  taskId: z.uuid(),
  title: z.string(),
  employerName: z.string(),
  agreedBudgetRwf: z.number().int(),
  completedAt: z.iso.datetime(),
  /** What the employer recorded paying, directly (FR-HIR-04). */
  payment: z
    .object({
      amountRwf: z.number().int(),
      method: z.string(),
      paidOn: z.iso.date(),
      confirmedAt: z.iso.datetime().nullable(),
    })
    .nullable(),
  /** The trainee's own stars for the employer, once given. */
  myStars: z.number().int().nullable(),
  /** The trainee can still rate (within 14 days, not yet rated). */
  canRate: z.boolean(),
  canDispute: z.boolean(),
});
export type TraineeCompletedJob = z.infer<typeof traineeCompletedJobSchema>;

export const traineeJobsResponseSchema = z.object({
  counts: z.record(z.enum(TraineeJobsTab), z.number().int()),
  page: z.number().int(),
  pageSize: z.number().int(),
  applied: z.array(traineeAppliedJobSchema),
  active: z.array(traineeActiveJobSchema),
  completed: z.array(traineeCompletedJobSchema),
});
export type TraineeJobsResponse = z.infer<typeof traineeJobsResponseSchema>;

export const markDoneResponseSchema = z.object({ doneMarkedAt: z.iso.datetime() });
