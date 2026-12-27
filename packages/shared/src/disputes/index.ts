import { z } from 'zod';
import {
  DISPUTE_NOTE_MAX,
  DisputeOutcome,
  DisputeParty,
  DisputeReason,
  DisputeStatus,
} from './task-dispute.js';
import { TaskStatus } from '../enums/index.js';
import { RatingDirection, RatingTag } from '../completion/index.js';

/*
 * Phase 4, PR 4: disputes and review moderation (AD14; FR-HIR-07,
 * FR-ADM-06). Either side opens a dispute on a task in progress, or up to
 * 14 days after it was completed. While it is open, completing and rating
 * pause; messages stay open. An admin reads the thread and records an
 * outcome: Withdrawn returns the task to where it was; the others close it
 * as Completed. Admins can hide a review but never change its stars.
 */

export * from './task-dispute.js';

export const ReviewHideReason = {
  RESOLVED_DISPUTE: 'RESOLVED_DISPUTE',
  ABUSIVE: 'ABUSIVE',
  CONTACT_INFO: 'CONTACT_INFO',
} as const;
export type ReviewHideReason = (typeof ReviewHideReason)[keyof typeof ReviewHideReason];
export const REVIEW_HIDE_REASONS = Object.values(ReviewHideReason);

// AD14 disputes (admin)

export const AdminDisputesTab = { ALL: 'ALL', OPEN: 'OPEN', RESOLVED: 'RESOLVED' } as const;
export type AdminDisputesTab = (typeof AdminDisputesTab)[keyof typeof AdminDisputesTab];
export const ADMIN_DISPUTES_TABS = Object.values(AdminDisputesTab);

export const adminDisputesQuerySchema = z.object({
  tab: z.enum(AdminDisputesTab).default(AdminDisputesTab.ALL),
  reason: z.enum(DisputeReason).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
export type AdminDisputesQuery = z.input<typeof adminDisputesQuerySchema>;

const partySchema = z.object({ name: z.string(), role: z.enum(DisputeParty) });

export const adminDisputeRowSchema = z.object({
  id: z.uuid(),
  reference: z.string(),
  task: z.object({ id: z.uuid(), title: z.string() }),
  openedBy: partySchema,
  against: partySchema,
  reason: z.enum(DisputeReason),
  openedAt: z.iso.datetime(),
  status: z.enum(DisputeStatus),
});
export type AdminDisputeRow = z.infer<typeof adminDisputeRowSchema>;

export const adminDisputesResponseSchema = z.object({
  disputes: z.array(adminDisputeRowSchema),
  counts: z.object({ ALL: z.number().int(), OPEN: z.number().int(), RESOLVED: z.number().int() }),
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
});
export type AdminDisputesResponse = z.infer<typeof adminDisputesResponseSchema>;

/** One line of the read-only transcript an admin sees. */
export const transcriptLineSchema = z.object({
  id: z.uuid(),
  author: partySchema.nullable(),
  body: z.string().nullable(),
  file: z.object({ id: z.uuid(), name: z.string(), sizeBytes: z.number().int() }).nullable(),
  /** A platform line (hired, marked done, completed, dispute opened/resolved). */
  event: z.string().nullable(),
  createdAt: z.iso.datetime(),
});
export type TranscriptLine = z.infer<typeof transcriptLineSchema>;

const contactSchema = z.object({
  name: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
});

export const adminDisputeDetailSchema = adminDisputeRowSchema.extend({
  description: z.string(),
  taskStatus: z.enum(TaskStatus),
  /** Where a withdrawn dispute returns the task. */
  statusBefore: z.enum(TaskStatus),
  agreedBudgetRwf: z.number().int().nullable(),
  recordedPaidRwf: z.number().int().nullable(),
  /** Staff only: direct contact for mediation (never shown publicly). */
  contacts: z.object({ employer: contactSchema, trainee: contactSchema }),
  transcript: z.array(transcriptLineSchema),
  outcome: z.enum(DisputeOutcome).nullable(),
  resolutionNote: z.string().nullable(),
  resolvedAt: z.iso.datetime().nullable(),
  resolvedBy: z.string().nullable(),
  ratingsHidden: z.boolean(),
});
export type AdminDisputeDetail = z.infer<typeof adminDisputeDetailSchema>;
export const adminDisputeDetailResponseSchema = z.object({ dispute: adminDisputeDetailSchema });

export const resolveDisputeSchema = z.object({
  outcome: z.enum(DisputeOutcome, 'Choose an outcome.'),
  note: z
    .string()
    .trim()
    .min(10, 'Write a note of at least 10 characters for both people.')
    .max(DISPUTE_NOTE_MAX, `Use at most ${DISPUTE_NOTE_MAX} characters.`),
  hideRatings: z.boolean().default(false),
});
export type ResolveDisputeInput = z.input<typeof resolveDisputeSchema>;

// AD14 reviews (admin)

export const AdminReviewsTab = { ALL: 'ALL', VISIBLE: 'VISIBLE', HIDDEN: 'HIDDEN' } as const;
export type AdminReviewsTab = (typeof AdminReviewsTab)[keyof typeof AdminReviewsTab];
export const ADMIN_REVIEWS_TABS = Object.values(AdminReviewsTab);

export const adminReviewsQuerySchema = z.object({
  tab: z.enum(AdminReviewsTab).default(AdminReviewsTab.ALL),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
export type AdminReviewsQuery = z.input<typeof adminReviewsQuerySchema>;

export const adminReviewSchema = z.object({
  id: z.uuid(),
  direction: z.enum(RatingDirection),
  raterName: z.string(),
  rateeName: z.string(),
  task: z.object({ id: z.uuid(), title: z.string() }),
  stars: z.number().int(),
  comment: z.string().nullable(),
  tags: z.array(z.enum(RatingTag)),
  createdAt: z.iso.datetime(),
  hidden: z.boolean(),
  hiddenReason: z.enum(ReviewHideReason).nullable(),
  hiddenAt: z.iso.datetime().nullable(),
});
export type AdminReview = z.infer<typeof adminReviewSchema>;

export const adminReviewsResponseSchema = z.object({
  reviews: z.array(adminReviewSchema),
  counts: z.object({ ALL: z.number().int(), VISIBLE: z.number().int(), HIDDEN: z.number().int() }),
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
});
export type AdminReviewsResponse = z.infer<typeof adminReviewsResponseSchema>;

export const hideReviewSchema = z.object({
  reason: z.enum(ReviewHideReason, 'Choose a reason.'),
});
export type HideReviewInput = z.input<typeof hideReviewSchema>;
export const adminReviewResponseSchema = z.object({ review: adminReviewSchema });
