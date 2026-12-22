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
