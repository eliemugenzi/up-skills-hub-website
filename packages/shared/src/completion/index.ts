import { z } from 'zod';
import { PaymentStatus, TaskStatus } from '../enums/index.js';
import { FeePaymentMethod, kigaliToday } from '../marketplace/index.js';
import { taskDisputeSchema } from '../disputes/task-dispute.js';

/*
 * Phase 4, PR 3: completing a task and rating each other (E5, T5, E6;
 * FR-HIR-04, FR-HIR-05, FR-EMP-04, FR-TRN-05, FR-TRN-06). The task budget is
 * paid directly between employer and trainee: the employer records it, the
 * trainee confirms it. Ratings are 1–5 stars, an optional comment and up to
 * four tags, one per direction per task, within 14 days of completion and
 * editable for 48 hours.
 */

export const RATING_WINDOW_DAYS = 14;
export const RATING_EDIT_HOURS = 48;
export const RATING_COMMENT_MAX = 500;
/** A reminder goes to whoever hasn't rated this many days before the window closes. */
export const RATING_REMINDER_DAYS_LEFT = 3;

/** How the employer paid the trainee (off the platform). */
export const DirectPaymentMethod = {
  MTN_MOMO: 'MTN_MOMO',
  AIRTEL_MONEY: 'AIRTEL_MONEY',
  BANK_TRANSFER: 'BANK_TRANSFER',
  CASH: 'CASH',
} as const;
export type DirectPaymentMethod = (typeof DirectPaymentMethod)[keyof typeof DirectPaymentMethod];
export const DIRECT_PAYMENT_METHODS = Object.values(DirectPaymentMethod);

export const RatingDirection = {
  EMPLOYER_TO_TRAINEE: 'EMPLOYER_TO_TRAINEE',
  TRAINEE_TO_EMPLOYER: 'TRAINEE_TO_EMPLOYER',
} as const;
export type RatingDirection = (typeof RatingDirection)[keyof typeof RatingDirection];

/** Tags an employer can give a trainee ("What stood out?"). */
export const TraineeRatingTag = {
  GREAT_COMMUNICATION: 'GREAT_COMMUNICATION',
  ON_TIME: 'ON_TIME',
  HIGH_QUALITY: 'HIGH_QUALITY',
  WOULD_HIRE_AGAIN: 'WOULD_HIRE_AGAIN',
} as const;
/** Tags a trainee can give an employer. */
export const EmployerRatingTag = {
  CLEAR_INSTRUCTIONS: 'CLEAR_INSTRUCTIONS',
  PAID_ON_TIME: 'PAID_ON_TIME',
  RESPECTFUL: 'RESPECTFUL',
  WOULD_WORK_AGAIN: 'WOULD_WORK_AGAIN',
} as const;
export const RatingTag = { ...TraineeRatingTag, ...EmployerRatingTag } as const;
export type RatingTag = (typeof RatingTag)[keyof typeof RatingTag];

/** The tags that fit a direction. */
export const RATING_TAGS: Record<RatingDirection, RatingTag[]> = {
  EMPLOYER_TO_TRAINEE: Object.values(TraineeRatingTag),
  TRAINEE_TO_EMPLOYER: Object.values(EmployerRatingTag),
};

/** The word under the stars. */
export const STAR_LABELS = ['', 'POOR', 'FAIR', 'GOOD', 'VERY_GOOD', 'EXCELLENT'] as const;

/** An average rounded to one decimal, as shown everywhere ("4.8"). */
export const ratingSummarySchema = z.object({
  average: z.number(),
  count: z.number().int(),
});
export type RatingSummary = z.infer<typeof ratingSummarySchema>;

// E5: complete a task

export const completeTaskSchema = z.object({
  delivered: z.literal(true, 'Confirm the work was delivered as agreed.'),
  amountRwf: z.coerce
    .number('Enter the amount you paid.')
    .int('Use whole francs.')
    .min(1, 'Enter the amount you paid.')
    .max(100_000_000, 'That amount is too large.'),
  method: z.enum(DirectPaymentMethod, 'Choose how you paid.'),
  paidOn: z.iso
    .date('Enter the date you paid.')
    .refine((value) => value <= kigaliToday(), 'The payment date can’t be in the future.'),
  reference: z
    .string()
    .trim()
    .max(60, 'Use at most 60 characters.')
    .optional()
    .transform((value) => (value ? value : undefined)),
});
export type CompleteTaskInput = z.input<typeof completeTaskSchema>;

export const directPaymentSchema = z.object({
  amountRwf: z.number().int(),
  method: z.enum(DirectPaymentMethod),
  paidOn: z.iso.date(),
  reference: z.string().nullable(),
  confirmedAt: z.iso.datetime().nullable(),
});
export type DirectPayment = z.infer<typeof directPaymentSchema>;

export const ratingSchema = z.object({
  id: z.uuid(),
  direction: z.enum(RatingDirection),
  stars: z.number().int().min(1).max(5),
  comment: z.string().nullable(),
  tags: z.array(z.enum(RatingTag)),
  createdAt: z.iso.datetime(),
  /** Until when the author can still change it. */
  editableUntil: z.iso.datetime(),
  /** Whether the author can still change it now. */
  editable: z.boolean(),
});
export type Rating = z.infer<typeof ratingSchema>;

export const taskCompletionSchema = z.object({
  taskId: z.uuid(),
  title: z.string(),
  status: z.enum(TaskStatus),
  trainee: z.object({ fullName: z.string(), photoUrl: z.string().nullable() }),
  agreedBudgetRwf: z.number().int(),
  hiredAt: z.iso.datetime(),
  doneMarkedAt: z.iso.datetime().nullable(),
  completedAt: z.iso.datetime().nullable(),
  payment: directPaymentSchema.nullable(),
  /** The employer's rating of the trainee, if given. */
  myRating: ratingSchema.nullable(),
  /** Whether the trainee has rated the employer (not what they said). */
  theyRated: z.boolean(),
  /** When rating closes (14 days after completion); null before completion. */
  rateUntil: z.iso.datetime().nullable(),
  canComplete: z.boolean(),
  canRate: z.boolean(),
  canDispute: z.boolean(),
  dispute: taskDisputeSchema.nullable(),
});
export type TaskCompletion = z.infer<typeof taskCompletionSchema>;
export const taskCompletionResponseSchema = z.object({ completion: taskCompletionSchema });

// Ratings (both directions)

export const rateSchema = z.object({
  stars: z.coerce.number('Choose a star rating.').int().min(1, 'Choose a star rating.').max(5),
  comment: z
    .string()
    .trim()
    .max(RATING_COMMENT_MAX, `Use at most ${RATING_COMMENT_MAX} characters.`)
    .optional()
    .transform((value) => (value ? value : undefined)),
  tags: z
    .array(z.enum(RatingTag))
    .max(4)
    .default([])
    .transform((tags) => [...new Set(tags)]),
});
export type RateInput = z.input<typeof rateSchema>;
export const ratingResponseSchema = z.object({ rating: ratingSchema });

/** T3 Completed: the trainee confirms the employer's direct payment arrived. */
export const confirmPaymentResponseSchema = z.object({ confirmedAt: z.iso.datetime() });

// T5 My ratings

export const TraineeRatingsTab = {
  RECEIVED: 'RECEIVED',
  GIVEN: 'GIVEN',
  TO_GIVE: 'TO_GIVE',
} as const;
export type TraineeRatingsTab = (typeof TraineeRatingsTab)[keyof typeof TraineeRatingsTab];
export const TRAINEE_RATINGS_TABS = Object.values(TraineeRatingsTab);

export const traineeRatingsQuerySchema = z.object({
  tab: z.enum(TraineeRatingsTab).default(TraineeRatingsTab.RECEIVED),
});

export const reviewCardSchema = z.object({
  taskId: z.uuid(),
  taskTitle: z.string(),
  /** The other side: the employer for received and given ratings. */
  name: z.string(),
  imageUrl: z.string().nullable(),
  rating: ratingSchema,
});
export type ReviewCard = z.infer<typeof reviewCardSchema>;

export const ratingToGiveSchema = z.object({
  taskId: z.uuid(),
  taskTitle: z.string(),
  employerName: z.string(),
  employerLogoUrl: z.string().nullable(),
  completedAt: z.iso.datetime(),
  rateUntil: z.iso.datetime(),
  daysLeft: z.number().int(),
});
export type RatingToGive = z.infer<typeof ratingToGiveSchema>;

export const traineeRatingsResponseSchema = z.object({
  summary: z.object({
    average: z.number().nullable(),
    count: z.number().int(),
    /** Received ratings per star, index 0 = 1 star. */
    distribution: z.array(z.number().int()).length(5),
    topTags: z.array(z.object({ tag: z.enum(RatingTag), count: z.number().int() })),
  }),
  counts: z.record(z.enum(TraineeRatingsTab), z.number().int()),
  received: z.array(reviewCardSchema),
  given: z.array(reviewCardSchema),
  toGive: z.array(ratingToGiveSchema),
});
export type TraineeRatingsResponse = z.infer<typeof traineeRatingsResponseSchema>;

// E6 Payments

export const EmployerPaymentsTab = { FEES: 'FEES', TRAINEES: 'TRAINEES' } as const;
export type EmployerPaymentsTab = (typeof EmployerPaymentsTab)[keyof typeof EmployerPaymentsTab];
export const EMPLOYER_PAYMENTS_TABS = Object.values(EmployerPaymentsTab);

export const employerPaymentsQuerySchema = z
  .object({
    tab: z.enum(EmployerPaymentsTab).default(EmployerPaymentsTab.FEES),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
  })
  .refine((query) => !query.from || !query.to || query.from <= query.to, {
    message: 'The start date must be before the end date.',
    path: ['to'],
  });
export type EmployerPaymentsQuery = z.input<typeof employerPaymentsQuerySchema>;

export const employerFeeRowSchema = z.object({
  paymentId: z.uuid(),
  date: z.iso.datetime(),
  taskId: z.uuid(),
  taskTitle: z.string(),
  amountRwf: z.number().int(),
  method: z.enum(FeePaymentMethod),
  reference: z.string(),
  status: z.enum(PaymentStatus),
  /** A receipt exists for paid and refunded fees. */
  hasReceipt: z.boolean(),
});
export type EmployerFeeRow = z.infer<typeof employerFeeRowSchema>;

export const employerTraineePaymentRowSchema = z.object({
  taskId: z.uuid(),
  taskTitle: z.string(),
  traineeName: z.string(),
  traineePhotoUrl: z.string().nullable(),
  amountRwf: z.number().int(),
  method: z.enum(DirectPaymentMethod),
  paidOn: z.iso.date(),
  reference: z.string().nullable(),
  confirmedAt: z.iso.datetime().nullable(),
});
export type EmployerTraineePaymentRow = z.infer<typeof employerTraineePaymentRowSchema>;

export const employerPaymentsResponseSchema = z.object({
  totals: z.object({
    feesPaidRwf: z.number().int(),
    tasksPosted: z.number().int(),
    refunded: z.number().int(),
    paidToTraineesRwf: z.number().int(),
    awaitingConfirmation: z.number().int(),
  }),
  fees: z.array(employerFeeRowSchema),
  trainees: z.array(employerTraineePaymentRowSchema),
});
export type EmployerPaymentsResponse = z.infer<typeof employerPaymentsResponseSchema>;
