import { z } from 'zod';

/* Dispute basics both sides see (no other shared imports, to avoid cycles). */

export const DISPUTE_WINDOW_DAYS = 14;
export const DISPUTE_DESCRIPTION_MIN = 20;
export const DISPUTE_DESCRIPTION_MAX = 1000;
export const DISPUTE_NOTE_MAX = 1000;
export const ADMIN_DISPUTES_PAGE_SIZE = 20;
export const ADMIN_REVIEWS_PAGE_SIZE = 20;

export const DisputeReason = {
  WORK_NOT_DELIVERED: 'WORK_NOT_DELIVERED',
  PAYMENT_NOT_RECEIVED: 'PAYMENT_NOT_RECEIVED',
  QUALITY: 'QUALITY',
  OTHER: 'OTHER',
} as const;
export type DisputeReason = (typeof DisputeReason)[keyof typeof DisputeReason];
export const DISPUTE_REASONS = Object.values(DisputeReason);

export const DisputeStatus = { OPEN: 'OPEN', RESOLVED: 'RESOLVED' } as const;
export type DisputeStatus = (typeof DisputeStatus)[keyof typeof DisputeStatus];
export const DISPUTE_STATUSES = Object.values(DisputeStatus);

export const DisputeOutcome = {
  EMPLOYER: 'EMPLOYER',
  TRAINEE: 'TRAINEE',
  SHARED: 'SHARED',
  WITHDRAWN: 'WITHDRAWN',
} as const;
export type DisputeOutcome = (typeof DisputeOutcome)[keyof typeof DisputeOutcome];
export const DISPUTE_OUTCOMES = Object.values(DisputeOutcome);

export const DisputeParty = { EMPLOYER: 'EMPLOYER', TRAINEE: 'TRAINEE' } as const;
export type DisputeParty = (typeof DisputeParty)[keyof typeof DisputeParty];

// Opening (employer or trainee)

export const openDisputeSchema = z.object({
  reason: z.enum(DisputeReason, 'Choose a reason.'),
  description: z
    .string()
    .trim()
    .min(
      DISPUTE_DESCRIPTION_MIN,
      `Describe what happened in at least ${DISPUTE_DESCRIPTION_MIN} characters.`,
    )
    .max(DISPUTE_DESCRIPTION_MAX, `Use at most ${DISPUTE_DESCRIPTION_MAX} characters.`),
});
export type OpenDisputeInput = z.input<typeof openDisputeSchema>;

/** A dispute as either side of the task sees it. */
export const taskDisputeSchema = z.object({
  id: z.uuid(),
  reference: z.string(),
  reason: z.enum(DisputeReason),
  description: z.string(),
  status: z.enum(DisputeStatus),
  openedByMe: z.boolean(),
  openedAt: z.iso.datetime(),
  outcome: z.enum(DisputeOutcome).nullable(),
  resolutionNote: z.string().nullable(),
  resolvedAt: z.iso.datetime().nullable(),
});
export type TaskDispute = z.infer<typeof taskDisputeSchema>;
export const taskDisputeResponseSchema = z.object({ dispute: taskDisputeSchema });
