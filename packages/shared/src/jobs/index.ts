import { z } from 'zod';
import { ApplicationStatus, TaskStatus } from '../enums/index.js';
import { taskAttachmentSchema } from '../marketplace/index.js';
import { skillSchema } from '../talent/index.js';

/*
 * Phase 3, PR 4: trainees and interns find open tasks (M3), read one and
 * apply (M4); employers follow their tasks in My Jobs (E2) and invite a
 * trainee from their public profile (M2 Hire Now).
 */

// M3 Browse Jobs (FR-JOB-01, FR-JOB-02)

export const JOBS_PAGE_SIZE = 10;

export const JobSort = {
  NEWEST: 'NEWEST',
  BUDGET_HIGH: 'BUDGET_HIGH',
  DEADLINE_SOON: 'DEADLINE_SOON',
} as const;
export type JobSort = (typeof JobSort)[keyof typeof JobSort];

/** Budget ranges offered as filters, in RWF. */
export const JobBudget = {
  UNDER_100K: 'UNDER_100K',
  FROM_100K_TO_300K: 'FROM_100K_TO_300K',
  FROM_300K_TO_1M: 'FROM_300K_TO_1M',
  OVER_1M: 'OVER_1M',
} as const;
export type JobBudget = (typeof JobBudget)[keyof typeof JobBudget];
export const JOB_BUDGET_RANGES: Record<JobBudget, { min: number; max: number | null }> = {
  UNDER_100K: { min: 0, max: 99_999 },
  FROM_100K_TO_300K: { min: 100_000, max: 300_000 },
  FROM_300K_TO_1M: { min: 300_001, max: 1_000_000 },
  OVER_1M: { min: 1_000_001, max: null },
};

/** Time left before applications close. */
export const JobDeadline = {
  WITHIN_7_DAYS: 'WITHIN_7_DAYS',
  FROM_7_TO_30_DAYS: 'FROM_7_TO_30_DAYS',
  OVER_30_DAYS: 'OVER_30_DAYS',
} as const;
export type JobDeadline = (typeof JobDeadline)[keyof typeof JobDeadline];

const manySkillIds = z
  .union([z.uuid(), z.array(z.uuid()).max(10)])
  .optional()
  .transform((value) => (value === undefined ? [] : Array.isArray(value) ? value : [value]));

export const jobListQuerySchema = z.object({
  /** Tasks asking for any of these skills. */
  skill: manySkillIds,
  budget: z.enum(JobBudget).optional(),
  deadline: z.enum(JobDeadline).optional(),
  /** Title, description, skill or employer. */
  q: z.string().trim().max(100).optional(),
  sort: z.enum(JobSort).default(JobSort.NEWEST),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
export type JobListQuery = z.input<typeof jobListQuerySchema>;

export const jobEmployerSchema = z.object({
  name: z.string(),
  logoUrl: z.string().nullable(),
  /** Trainees' ratings of this employer; null until the first one ("New employer"). */
  rating: z.object({ average: z.number(), count: z.number().int() }).nullable(),
});
export type JobEmployer = z.infer<typeof jobEmployerSchema>;

export const jobCardSchema = z.object({
  id: z.uuid(),
  reference: z.string(),
  title: z.string(),
  /** The start of the description, plain text. */
  excerpt: z.string(),
  budgetRwf: z.number().int(),
  /** Applications close at the end of this day (Kigali). */
  deadlineOn: z.iso.date(),
  /** Whole days left, counting today; 0 on the last day. */
  daysLeft: z.number().int(),
  skills: z.array(skillSchema),
  employer: jobEmployerSchema,
  /** When the task went live. */
  postedAt: z.iso.datetime(),
  applicantCount: z.number().int(),
});
export type JobCard = z.infer<typeof jobCardSchema>;

export const jobSkillCountSchema = skillSchema.extend({ count: z.number().int() });

export const jobListResponseSchema = z.object({
  jobs: z.array(jobCardSchema),
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
  /** Open tasks per skill, for the filter list (skills with at least one). */
  skillCounts: z.array(jobSkillCountSchema),
});
export type JobListResponse = z.infer<typeof jobListResponseSchema>;

// M4 Task details and apply (FR-JOB-03, FR-JOB-04)

export const APPLICATION_MESSAGE_MIN = 30;
export const APPLICATION_MESSAGE_MAX = 1000;

export const applyForTaskSchema = z.object({
  coverMessage: z
    .string()
    .trim()
    .min(APPLICATION_MESSAGE_MIN, `Write at least ${APPLICATION_MESSAGE_MIN} characters.`)
    .max(APPLICATION_MESSAGE_MAX, `Use at most ${APPLICATION_MESSAGE_MAX} characters.`),
  proposedPriceRwf: z
    .number('Enter a whole number of RWF.')
    .int('Enter a whole number of RWF.')
    .min(1_000, 'Propose at least 1,000 RWF.')
    .max(100_000_000, 'Propose at most 100,000,000 RWF.')
    .nullable(),
  deliveryDays: z
    .number('Enter a number of days.')
    .int('Enter a whole number of days.')
    .min(1, 'Enter at least 1 day.')
    .max(365, 'Enter at most 365 days.')
    .nullable(),
});
export type ApplyForTaskInput = z.infer<typeof applyForTaskSchema>;

export const myApplicationSchema = z.object({
  id: z.uuid(),
  status: z.enum(ApplicationStatus),
  coverMessage: z.string(),
  proposedPriceRwf: z.number().int().nullable(),
  deliveryDays: z.number().int().nullable(),
  appliedAt: z.iso.datetime(),
});
export type MyApplication = z.infer<typeof myApplicationSchema>;

/** Why the viewer can't apply, when they can't. */
export const ApplyBlock = {
  /** Not signed in: offer trainee login. */
  SIGNED_OUT: 'SIGNED_OUT',
  /** Employers and admins don't apply. */
  NOT_TRAINEE: 'NOT_TRAINEE',
  /** The task stopped taking applications. */
  CLOSED: 'CLOSED',
} as const;
export type ApplyBlock = (typeof ApplyBlock)[keyof typeof ApplyBlock];

export const jobDetailSchema = jobCardSchema.extend({
  /** Null until an admin approves the task (only its employer and admins see it then). */
  deadlineOn: z.iso.date().nullable(),
  /** Null until the task goes live. */
  postedAt: z.iso.datetime().nullable(),
  /** Why an admin turned the task down; for its employer and admins only. */
  rejectMessage: z.string().nullable(),
  description: z.string(),
  status: z.enum(TaskStatus),
  /** Set when the deadline was given in days. */
  deadlineDays: z.number().int().nullable(),
  /** Shown to signed-in trainees, interns, the employer and admins only. */
  attachments: z.array(taskAttachmentSchema),
  viewer: z.object({
    canApply: z.boolean(),
    block: z.enum(ApplyBlock).nullable(),
    /** The viewer's application, withdrawn ones included. */
    application: myApplicationSchema.nullable(),
    /** The employer invited this trainee (M2 Hire Now). */
    invited: z.boolean(),
    /** The viewer posted this task. */
    isOwner: z.boolean(),
  }),
});
export type JobDetail = z.infer<typeof jobDetailSchema>;
export const jobDetailResponseSchema = z.object({ job: jobDetailSchema });

/** What the apply drawer shows as "the card the employer will see". */
export const applicantCardSchema = z.object({
  fullName: z.string(),
  photoUrl: z.string().nullable(),
  headline: z.string().nullable(),
  skills: z.array(skillSchema),
  /** Public profile, when the trainee has made it public. */
  slug: z.string().nullable(),
});
export type ApplicantCard = z.infer<typeof applicantCardSchema>;
export const applicantCardResponseSchema = z.object({ card: applicantCardSchema });

export const applicationResponseSchema = z.object({ application: myApplicationSchema });

// E2 My Jobs (FR-EMP-02, FR-EMP-03)

export const MyJobsTab = {
  ALL: 'ALL',
  PENDING_PAYMENT: 'PENDING_PAYMENT',
  PENDING_APPROVAL: 'PENDING_APPROVAL',
  OPEN: 'OPEN',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
  CLOSED: 'CLOSED',
} as const;
export type MyJobsTab = (typeof MyJobsTab)[keyof typeof MyJobsTab];
export const MY_JOBS_TABS = Object.values(MyJobsTab);

/** CLOSED gathers tasks that ended without being done. */
export const MY_JOBS_TAB_STATUSES: Record<Exclude<MyJobsTab, 'ALL'>, TaskStatus[]> = {
  PENDING_PAYMENT: [TaskStatus.PENDING_PAYMENT],
  PENDING_APPROVAL: [TaskStatus.PENDING_APPROVAL],
  OPEN: [TaskStatus.OPEN],
  IN_PROGRESS: [TaskStatus.IN_PROGRESS, TaskStatus.DISPUTED],
  COMPLETED: [TaskStatus.COMPLETED],
  CLOSED: [TaskStatus.REJECTED, TaskStatus.CANCELLED, TaskStatus.EXPIRED],
};

export const MY_JOBS_PAGE_SIZE = 20;

export const myJobsQuerySchema = z.object({
  tab: z.enum(MyJobsTab).default(MyJobsTab.ALL),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
export type MyJobsQuery = z.input<typeof myJobsQuerySchema>;

export const myJobSchema = z.object({
  id: z.uuid(),
  reference: z.string(),
  title: z.string(),
  skills: z.array(skillSchema),
  budgetRwf: z.number().int(),
  status: z.enum(TaskStatus),
  deadlineDays: z.number().int().nullable(),
  deadlineOn: z.iso.date().nullable(),
  createdAt: z.iso.datetime(),
  applicantCount: z.number().int(),
  /** Paid but sent back: the reason, for the Rejected row. */
  rejectMessage: z.string().nullable(),
  /** What cancelling would do now (null: can't be cancelled). */
  cancel: z.enum(['DISCARD', 'REFUND', 'NO_REFUND']).nullable(),
});
export type MyJob = z.infer<typeof myJobSchema>;

export const myJobsResponseSchema = z.object({
  jobs: z.array(myJobSchema),
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
  counts: z.record(z.enum(MyJobsTab), z.number().int()),
});
export type MyJobsResponse = z.infer<typeof myJobsResponseSchema>;

export const cancelTaskResponseSchema = z.object({
  /** True when the posting fee was refunded (simulated). */
  refunded: z.boolean(),
});

// M2 Hire Now: invite a trainee to an open task (FR-PRF-03)

export const invitableTaskSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  budgetRwf: z.number().int(),
  deadlineOn: z.iso.date(),
  /** Already invited, or already applied: can't invite again. */
  invited: z.boolean(),
  applied: z.boolean(),
});
export type InvitableTask = z.infer<typeof invitableTaskSchema>;
export const invitableTasksResponseSchema = z.object({ tasks: z.array(invitableTaskSchema) });

export const inviteTraineeSchema = z.object({ slug: z.string().trim().min(1).max(80) });
export type InviteTraineeInput = z.infer<typeof inviteTraineeSchema>;
