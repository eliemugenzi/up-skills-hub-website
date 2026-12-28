import { z } from 'zod';

/** Weeks shown on the overview's registrations chart. */
export const OVERVIEW_WEEKS = 12;
/** Programs listed on the overview's top programs chart. */
export const OVERVIEW_TOP_PROGRAMS = 5;
/** Lines in the overview's recent activity table. */
export const OVERVIEW_ACTIVITY = 6;

/** AD1 action queue: things waiting for an admin, linked to the screen that handles them. */
export const overviewQueueSchema = z.object({
  newRegistrations: z.number().int(),
  paymentsToConfirm: z.number().int(),
  readyForAccount: z.number().int(),
  employersToApprove: z.number().int(),
  /** FR-TRA-04: active trainees and interns with a program that has no trainer. */
  unassignedTrainees: z.number().int(),
});

/** AD1 figures for the current calendar month in Kigali. */
export const overviewMonthSchema = z.object({
  /** First day of the month, YYYY-MM-DD. */
  month: z.string(),
  registrations: z.number().int(),
  registrationsLastMonth: z.number().int(),
  accountsCreated: z.number().int(),
  /** Integer RWF. */
  feesRecorded: z.number().int(),
  feesCount: z.number().int(),
  activeTrainees: z.number().int(),
  activeInterns: z.number().int(),
});

export const overviewWeekSchema = z.object({
  /** Monday of the week in Kigali, YYYY-MM-DD. */
  weekStart: z.string(),
  count: z.number().int(),
});

export const overviewProgramSchema = z.object({
  name: z.string(),
  count: z.number().int(),
});

export const overviewActivitySchema = z.object({
  id: z.string(),
  at: z.string(),
  actor: z.string().nullable(),
  /** Audit action, e.g. "trainee.create". */
  action: z.string(),
  /** Who or what it was about, e.g. the person's name. */
  subject: z.string().nullable(),
  detail: z.string().nullable(),
});

export const adminOverviewResponseSchema = z.object({
  queue: overviewQueueSchema,
  month: overviewMonthSchema,
  /** Oldest first, OVERVIEW_WEEKS weeks ending with the current one. */
  weekly: z.array(overviewWeekSchema),
  /** Registrations per program this quarter, most first. */
  topPrograms: z.array(overviewProgramSchema),
  /** First day of the current quarter, YYYY-MM-DD. */
  quarter: z.string(),
  activity: z.array(overviewActivitySchema),
});

export type OverviewQueue = z.infer<typeof overviewQueueSchema>;
export type OverviewMonth = z.infer<typeof overviewMonthSchema>;
export type OverviewWeek = z.infer<typeof overviewWeekSchema>;
export type OverviewProgram = z.infer<typeof overviewProgramSchema>;
export type OverviewActivity = z.infer<typeof overviewActivitySchema>;
export type AdminOverview = z.infer<typeof adminOverviewResponseSchema>;

// AD8 Reports (FR-ADM-09)

export const ReportPeriod = {
  THIS_MONTH: 'THIS_MONTH',
  LAST_MONTH: 'LAST_MONTH',
  THIS_YEAR: 'THIS_YEAR',
  CUSTOM: 'CUSTOM',
} as const;
export type ReportPeriod = (typeof ReportPeriod)[keyof typeof ReportPeriod];
export const REPORT_PERIODS = Object.values(ReportPeriod);

/** The eight AD8 cards; each exports on its own or together. */
export const ReportKey = {
  REGISTRATIONS: 'REGISTRATIONS',
  PROGRAMS: 'PROGRAMS',
  ACCOUNTS: 'ACCOUNTS',
  REGISTRATION_FEES: 'REGISTRATION_FEES',
  TASKS: 'TASKS',
  POSTING_FEES: 'POSTING_FEES',
  TRAINEE_RATING: 'TRAINEE_RATING',
  SKILLS: 'SKILLS',
} as const;
export type ReportKey = (typeof ReportKey)[keyof typeof ReportKey];
export const REPORT_KEYS = Object.values(ReportKey);

/** A custom period is at most a year long. */
export const REPORT_MAX_DAYS = 366;

const periodFields = {
  period: z.enum(ReportPeriod).default(ReportPeriod.THIS_MONTH),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
};

/** A custom period needs both dates, in order, and at most a year apart. */
function checkPeriod(
  query: { period: ReportPeriod; from?: string; to?: string },
  ctx: z.RefinementCtx,
) {
  if (query.period !== ReportPeriod.CUSTOM) return;
  if (!query.from || !query.to) {
    ctx.addIssue({ code: 'custom', path: ['from'], message: 'Choose a start and end date.' });
    return;
  }
  const days = (Date.parse(query.to) - Date.parse(query.from)) / 86_400_000;
  if (days < 0) {
    ctx.addIssue({
      code: 'custom',
      path: ['to'],
      message: 'The end date must be after the start.',
    });
  } else if (days >= REPORT_MAX_DAYS) {
    ctx.addIssue({ code: 'custom', path: ['to'], message: 'Choose a period of at most a year.' });
  }
}

export const reportsQuerySchema = z.object(periodFields).superRefine(checkPeriod);
export type ReportsQuery = z.input<typeof reportsQuerySchema>;

/** `reports` is a comma-separated list of keys; none means all eight. */
export const reportsExportQuerySchema = z
  .object({
    ...periodFields,
    reports: z
      .string()
      .optional()
      .transform((value, ctx) => {
        if (!value) return [...REPORT_KEYS];
        const keys = [...new Set(value.split(','))];
        if (keys.some((key) => !REPORT_KEYS.includes(key as ReportKey))) {
          ctx.addIssue({ code: 'custom', message: 'Choose reports from the list.' });
          return z.NEVER;
        }
        return keys as ReportKey[];
      }),
  })
  .superRefine(checkPeriod);
export type ReportsExportQuery = z.input<typeof reportsExportQuerySchema>;

/** One bucket of a time series; `start` is the bucket's first Kigali day. */
const pointSchema = z.object({ start: z.iso.date(), value: z.number() });
const rankedSchema = z.object({ name: z.string(), count: z.number().int() });

export const reportsResponseSchema = z.object({
  period: z.object({ preset: z.enum(ReportPeriod), from: z.iso.date(), to: z.iso.date() }),
  /** Totals for the period of the same length just before, for "vs previous period". */
  registrations: z.object({
    total: z.number().int(),
    previous: z.number().int(),
    /** Weekly for periods up to 13 weeks, monthly beyond. */
    bucket: z.enum(['WEEK', 'MONTH']),
    series: z.array(pointSchema),
  }),
  programs: z.object({
    programCount: z.number().int(),
    total: z.number().int(),
    previous: z.number().int(),
    top: z.array(rankedSchema),
  }),
  accounts: z.object({
    total: z.number().int(),
    previous: z.number().int(),
    trainees: z.number().int(),
    interns: z.number().int(),
    employers: z.number().int(),
    /** The last six months up to the period's end. */
    series: z.array(
      z.object({
        start: z.iso.date(),
        trainees: z.number().int(),
        interns: z.number().int(),
        employers: z.number().int(),
      }),
    ),
  }),
  registrationFees: z.object({
    totalRwf: z.number().int(),
    previousRwf: z.number().int(),
    series: z.array(pointSchema),
  }),
  tasks: z.object({
    posted: z.number().int(),
    approved: z.number().int(),
    completed: z.number().int(),
    previousCompleted: z.number().int(),
    series: z.array(
      z.object({
        start: z.iso.date(),
        posted: z.number().int(),
        approved: z.number().int(),
        completed: z.number().int(),
      }),
    ),
  }),
  postingFees: z.object({
    totalRwf: z.number().int(),
    previousRwf: z.number().int(),
    series: z.array(pointSchema),
  }),
  traineeRating: z.object({
    average: z.number().nullable(),
    previous: z.number().nullable(),
    count: z.number().int(),
    series: z.array(z.object({ start: z.iso.date(), value: z.number().nullable() })),
  }),
  skills: z.object({
    total: z.number().int(),
    previous: z.number().int(),
    top: z.array(rankedSchema),
  }),
});
export type ReportsResponse = z.infer<typeof reportsResponseSchema>;
