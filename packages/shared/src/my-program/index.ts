import { z } from 'zod';
import { COURSE_MODES, PAYMENT_FREQUENCIES } from '../content/index.js';
import { EnrolmentStatus, PAYMENT_METHODS } from '../registrations/index.js';

/*
 * Phase 4, PR 5a: T7 My program (FR-TRN-01). What a trainee follows: the
 * schedule and start date, the topics covered (from the program's "What
 * you'll learn" list, ticked by staff per enrolment), the course outline,
 * the program's announcements, and the monthly fees staff record. A month
 * is due by the fee due day (an admin setting, 5th by default), then overdue.
 */

export const FEE_DUE_DAY_DEFAULT = 5;
export const ENROLMENT_SCHEDULE_MAX = 120;
export const ANNOUNCEMENT_TITLE_MAX = 120;
export const ANNOUNCEMENT_BODY_MAX = 1000;
/** Announcements shown on T7, newest first. */
export const MY_PROGRAM_ANNOUNCEMENTS = 10;

export const TopicState = {
  COVERED: 'COVERED',
  CURRENT: 'CURRENT',
  UPCOMING: 'UPCOMING',
} as const;
export type TopicState = (typeof TopicState)[keyof typeof TopicState];

export const FeeMonthStatus = {
  PAID: 'PAID',
  DUE: 'DUE',
  OVERDUE: 'OVERDUE',
  UPCOMING: 'UPCOMING',
} as const;
export type FeeMonthStatus = (typeof FeeMonthStatus)[keyof typeof FeeMonthStatus];

const feePaymentSchema = z.object({
  id: z.uuid(),
  amountRwf: z.number().int(),
  method: z.enum(PAYMENT_METHODS),
  reference: z.string().nullable(),
  paidOn: z.iso.date(),
});

export const feeMonthSchema = z.object({
  /** The month's first day, YYYY-MM-01. */
  month: z.iso.date(),
  amountRwf: z.number().int(),
  status: z.enum(FeeMonthStatus),
  /** The day it is due (the fee due day of that month). */
  dueOn: z.iso.date(),
  payment: feePaymentSchema.nullable(),
});
export type FeeMonth = z.infer<typeof feeMonthSchema>;

export const programAnnouncementSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  body: z.string(),
  publishedAt: z.iso.datetime(),
});
export type ProgramAnnouncement = z.infer<typeof programAnnouncementSchema>;

export const myProgramSchema = z.object({
  enrolmentId: z.uuid(),
  program: z.object({
    slug: z.string(),
    name: z.string(),
    category: z.string(),
  }),
  mode: z.enum(COURSE_MODES).nullable(),
  /** Where onsite classes happen, from the program's schedule. */
  location: z.string().nullable(),
  /** e.g. "Tue & Thu 09:00–12:00", set by staff. */
  schedule: z.string().nullable(),
  startedOn: z.iso.date(),
  status: z.enum(EnrolmentStatus),
  completedOn: z.iso.date().nullable(),
  /** Months in the program, when its duration is known. */
  durationMonths: z.number().int().nullable(),
  /** The current month, 1-based and capped at the duration. */
  currentMonth: z.number().int(),
  topics: z.array(z.object({ name: z.string(), state: z.enum(TopicState) })),
  outline: z
    .object({
      url: z.string(),
      name: z.string().nullable(),
      sizeBytes: z.number().int().nullable(),
      uploadedAt: z.iso.datetime().nullable(),
    })
    .nullable(),
  announcements: z.array(programAnnouncementSchema),
  fees: z.object({
    amountRwf: z.number().int().nullable(),
    frequency: z.enum(PAYMENT_FREQUENCIES).nullable(),
    months: z.array(feeMonthSchema),
    registrationFee: z.object({ amountRwf: z.number().int(), paidOn: z.iso.date() }).nullable(),
  }),
});
export type MyProgram = z.infer<typeof myProgramSchema>;

export const myProgramsResponseSchema = z.object({
  /** The tabs: every training enrolment (the internship has its own page). */
  enrolments: z.array(z.object({ enrolmentId: z.uuid(), name: z.string() })),
  /** The chosen one (the first by default), or null with none. */
  program: myProgramSchema.nullable(),
});
export type MyProgramsResponse = z.infer<typeof myProgramsResponseSchema>;

export const myProgramQuerySchema = z.object({ enrolment: z.uuid().optional() });

// Admin: per enrolment

export const enrolmentProgressSchema = z.object({
  startedOn: z.iso.date('Enter the start date.'),
  schedule: z
    .string()
    .trim()
    .max(ENROLMENT_SCHEDULE_MAX, `Use at most ${ENROLMENT_SCHEDULE_MAX} characters.`)
    .transform((value) => value || null)
    .nullable(),
  /** Names from the program's "What you'll learn" list. */
  topicsCovered: z.array(z.string().trim().min(1).max(120)).max(50),
  currentTopic: z.string().trim().min(1).max(120).nullable(),
});
export type EnrolmentProgressInput = z.input<typeof enrolmentProgressSchema>;

export const recordFeePaymentSchema = z
  .object({
    month: z.iso.date().refine((value) => value.endsWith('-01'), 'Choose a month.'),
    amountRwf: z.coerce
      .number('Enter the amount paid.')
      .int('Use whole RWF.')
      .min(1, 'Enter the amount paid.')
      .max(10_000_000),
    method: z.enum(PAYMENT_METHODS, 'Choose how it was paid.'),
    reference: z
      .string()
      .trim()
      .max(60)
      .transform((value) => value || null)
      .nullable(),
    paidOn: z.iso.date('Enter the date it was paid.'),
  })
  .superRefine((value, ctx) => {
    if (value.method !== 'CASH' && !value.reference) {
      ctx.addIssue({
        code: 'custom',
        path: ['reference'],
        message: 'Enter the payment reference.',
      });
    }
    const latest = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    if (value.paidOn > latest) {
      ctx.addIssue({
        code: 'custom',
        path: ['paidOn'],
        message: 'The date cannot be in the future.',
      });
    }
  });
export type RecordFeePaymentInput = z.input<typeof recordFeePaymentSchema>;

/** The admin trainee page's view of one enrolment's progress and fees. */
export const adminEnrolmentProgressSchema = z.object({
  enrolmentId: z.uuid(),
  startedOn: z.iso.date(),
  schedule: z.string().nullable(),
  /** The program's "What you'll learn" list, in order. */
  topics: z.array(z.string()),
  topicsCovered: z.array(z.string()),
  currentTopic: z.string().nullable(),
  fees: z.object({
    amountRwf: z.number().int().nullable(),
    frequency: z.enum(PAYMENT_FREQUENCIES).nullable(),
    months: z.array(feeMonthSchema),
  }),
});
export type AdminEnrolmentProgress = z.infer<typeof adminEnrolmentProgressSchema>;
export const adminEnrolmentProgressResponseSchema = z.object({
  progress: adminEnrolmentProgressSchema,
});

// Admin: program announcements

export const announcementInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Write a title.')
    .max(ANNOUNCEMENT_TITLE_MAX, `Use at most ${ANNOUNCEMENT_TITLE_MAX} characters.`),
  body: z
    .string()
    .trim()
    .min(10, 'Write at least 10 characters.')
    .max(ANNOUNCEMENT_BODY_MAX, `Use at most ${ANNOUNCEMENT_BODY_MAX} characters.`),
});
export type AnnouncementInput = z.input<typeof announcementInputSchema>;

export const adminAnnouncementsResponseSchema = z.object({
  announcements: z.array(programAnnouncementSchema),
});
export const adminAnnouncementResponseSchema = z.object({
  announcement: programAnnouncementSchema,
});
