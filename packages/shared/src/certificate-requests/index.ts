import { z } from 'zod';
import { MemberKind } from '../auth/index.js';
import { isoDateSchema } from '../leads/index.js';

/*
 * Certificate requests (docs/certificate-generation.md 3–5, FR-CRT-01..17).
 * A trainee or intern asks for a certificate once staff have marked the
 * enrolment completed (decided 28 Dec 2026). Their trainer checks it, then an
 * admin approves and issues it. A program with no trainer goes straight to
 * the admin. One open request per enrolment.
 */

export const CertificateRequestStatus = {
  PENDING_REVIEW: 'PENDING_REVIEW',
  CHANGES_REQUESTED: 'CHANGES_REQUESTED',
  PENDING_APPROVAL: 'PENDING_APPROVAL',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED',
  ISSUED: 'ISSUED',
} as const;
export type CertificateRequestStatus =
  (typeof CertificateRequestStatus)[keyof typeof CertificateRequestStatus];
export const CERTIFICATE_REQUEST_STATUSES = Object.values(CertificateRequestStatus);

/** Statuses that block a second request for the same program (FR-CRT-09). */
export const OPEN_CERTIFICATE_REQUEST_STATUSES: readonly CertificateRequestStatus[] = [
  CertificateRequestStatus.PENDING_REVIEW,
  CertificateRequestStatus.CHANGES_REQUESTED,
  CertificateRequestStatus.PENDING_APPROVAL,
];

/** What happened to a request, in its history (FR-CRT-16). */
export const CertificateRequestAction = {
  SUBMITTED: 'SUBMITTED',
  EDITED: 'EDITED',
  RESUBMITTED: 'RESUBMITTED',
  CANCELLED: 'CANCELLED',
  TRAINER_APPROVED: 'TRAINER_APPROVED',
  CHANGES_REQUESTED: 'CHANGES_REQUESTED',
  REJECTED: 'REJECTED',
  ISSUED: 'ISSUED',
} as const;
export type CertificateRequestAction =
  (typeof CertificateRequestAction)[keyof typeof CertificateRequestAction];
export const CERTIFICATE_REQUEST_ACTIONS = Object.values(CertificateRequestAction);

/** FR-CRT-05: the two documents interns upload. */
export const RequestDocumentKind = {
  FINAL_REPORT: 'FINAL_REPORT',
  LOGBOOK: 'LOGBOOK',
} as const;
export type RequestDocumentKind = (typeof RequestDocumentKind)[keyof typeof RequestDocumentKind];
export const REQUEST_DOCUMENT_KINDS = Object.values(RequestDocumentKind);

/** NFR-CRT-03: PDF or Word (.docx), up to 10 MB each. */
export const REQUEST_DOCUMENT = {
  maxBytes: 10 * 1024 * 1024,
  mimeTypes: [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ],
  extensions: ['.pdf', '.docx'],
} as const;

export const CERTIFICATE_REQUEST_LIMITS = {
  recipientName: 60,
  projectName: 120,
  projectDescription: 1000,
  accomplishments: 1500,
  link: 300,
  note: 1000,
} as const;

/** FR-CRT-17: requests waiting longer than this many working days are highlighted. */
export const REQUEST_OVERDUE_WORKING_DAYS = 5;

/** Monday–Friday days from one instant to another, in Kigali (UTC+2, no DST). */
export function workingDaysBetween(from: Date, to = new Date()): number {
  const day = (date: Date) => {
    const kigali = new Date(date.getTime() + 2 * 3_600_000);
    return Date.UTC(kigali.getUTCFullYear(), kigali.getUTCMonth(), kigali.getUTCDate());
  };
  let count = 0;
  for (let at = day(from) + 86_400_000; at <= day(to); at += 86_400_000) {
    const weekday = new Date(at).getUTCDay();
    if (weekday !== 0 && weekday !== 6) count += 1;
  }
  return count;
}

const L = CERTIFICATE_REQUEST_LIMITS;
const text = (max: number, message: string) => z.string().trim().min(1, message).max(max);
const optionalLink = z
  .string()
  .trim()
  .max(L.link)
  .pipe(
    z.union([
      z.literal(''),
      z.url({ protocol: /^https?$/, error: 'Enter a full web address starting with https://' }),
    ]),
  )
  .transform((value) => value || null);

/**
 * The request form (FR-CRT-01..06). It arrives as multipart form data with
 * the documents, so the declaration may be the string "true".
 */
export const certificateRequestInputSchema = z
  .object({
    enrolmentId: z.uuid('Choose the program.'),
    recipientName: text(L.recipientName, 'Enter your name as it should appear.'),
    startDate: isoDateSchema,
    endDate: isoDateSchema,
    projectName: text(L.projectName, 'Enter the project name.'),
    projectDescription: text(L.projectDescription, 'Describe the project.'),
    accomplishments: text(L.accomplishments, 'Tell us what you accomplished.'),
    projectLink: optionalLink.optional().default(''),
    liveLink: optionalLink.optional().default(''),
    declaration: z
      .union([z.literal(true), z.literal('true')], {
        error: 'Confirm the declaration to send your request.',
      })
      .transform(() => true as const),
  })
  .refine((value) => value.endDate > value.startDate, {
    message: 'The end date must be after the start date.',
    path: ['endDate'],
  });
export type CertificateRequestInput = z.input<typeof certificateRequestInputSchema>;
export type CertificateRequestData = z.output<typeof certificateRequestInputSchema>;

export const requestDocumentSchema = z.object({
  kind: z.enum(REQUEST_DOCUMENT_KINDS),
  name: z.string(),
  size: z.number().int(),
  type: z.string(),
  uploadedAt: z.iso.datetime(),
  /** Download link for the owner, their trainer and admins. */
  url: z.string(),
});
export type RequestDocument = z.infer<typeof requestDocumentSchema>;

export const ReviewerRole = { TRAINER: 'TRAINER', ADMIN: 'ADMIN', HOLDER: 'HOLDER' } as const;
export type ReviewerRole = (typeof ReviewerRole)[keyof typeof ReviewerRole];

export const certificateRequestEventSchema = z.object({
  action: z.enum(CERTIFICATE_REQUEST_ACTIONS),
  actorName: z.string().nullable(),
  actorRole: z.enum(Object.values(ReviewerRole)),
  note: z.string().nullable(),
  /** Notes only staff see (the trainer's note to the admin). */
  internal: z.boolean(),
  at: z.iso.datetime(),
});
export type CertificateRequestEvent = z.infer<typeof certificateRequestEventSchema>;

export const certificateRequestSchema = z.object({
  id: z.uuid(),
  status: z.enum(CERTIFICATE_REQUEST_STATUSES),
  enrolmentId: z.uuid(),
  memberId: z.string(),
  kind: z.enum(Object.values(MemberKind)),
  fullName: z.string(),
  recipientName: z.string(),
  programLabel: z.string(),
  startDate: isoDateSchema,
  endDate: isoDateSchema,
  projectName: z.string(),
  projectDescription: z.string(),
  accomplishments: z.string(),
  projectLink: z.string().nullable(),
  liveLink: z.string().nullable(),
  documents: z.array(requestDocumentSchema),
  submittedAt: z.iso.datetime(),
  /** When it reached its current status: the start of the wait in a queue. */
  statusChangedAt: z.iso.datetime(),
  /** The latest reviewer note the person should see (changes requested or rejected). */
  reviewNote: z
    .object({
      action: z.enum(CERTIFICATE_REQUEST_ACTIONS),
      by: z.string().nullable(),
      note: z.string().nullable(),
      at: z.iso.datetime(),
    })
    .nullable(),
  /** For staff: the trainer who reviews it now, or who approved it. */
  trainer: z.object({ id: z.uuid(), name: z.string() }).nullable(),
  /** CQ9: the name on the certificate differs from the account name. */
  nameChanged: z.boolean(),
  certificateId: z.uuid().nullable(),
  history: z.array(certificateRequestEventSchema),
});
export type CertificateRequest = z.infer<typeof certificateRequestSchema>;

/** A program the person can ask a certificate for (completed, no certificate, no open request). */
export const certificateRequestOptionSchema = z.object({
  enrolmentId: z.uuid(),
  programLabel: z.string(),
  startDate: isoDateSchema,
  endDate: isoDateSchema.nullable(),
});
export type CertificateRequestOption = z.infer<typeof certificateRequestOptionSchema>;

export const myCertificateRequestsResponseSchema = z.object({
  memberId: z.string(),
  kind: z.enum(Object.values(MemberKind)),
  fullName: z.string(),
  requests: z.array(certificateRequestSchema),
  options: z.array(certificateRequestOptionSchema),
});
export type MyCertificateRequestsResponse = z.infer<typeof myCertificateRequestsResponseSchema>;

export const certificateRequestResponseSchema = z.object({ request: certificateRequestSchema });
export type CertificateRequestResponse = z.infer<typeof certificateRequestResponseSchema>;

/* ------------------------------------------------------------ reviewing */

export const TrainerDecision = {
  APPROVE: 'APPROVE',
  REQUEST_CHANGES: 'REQUEST_CHANGES',
  REJECT: 'REJECT',
} as const;
export type TrainerDecision = (typeof TrainerDecision)[keyof typeof TrainerDecision];

const noteSchema = z.string().trim().max(L.note).optional().default('');
const needsNote = (value: { decision: string; note: string }) =>
  value.decision === TrainerDecision.APPROVE || value.note.length > 0;
const noteMessage = 'Write a note so they know what to change or why.';

/** FR-CRT-12: a note is required to ask for changes or reject. */
export const trainerDecisionSchema = z
  .object({ decision: z.enum(Object.values(TrainerDecision)), note: noteSchema })
  .refine(needsNote, { message: noteMessage, path: ['note'] });
export type TrainerDecisionInput = z.input<typeof trainerDecisionSchema>;

export const AdminDecision = {
  ISSUE: 'ISSUE',
  REQUEST_CHANGES: 'REQUEST_CHANGES',
  REJECT: 'REJECT',
} as const;
export type AdminDecision = (typeof AdminDecision)[keyof typeof AdminDecision];

/** FR-CRT-14: the admin may correct the printed fields before issuing (logged). */
export const adminDecisionSchema = z
  .object({
    decision: z.enum(Object.values(AdminDecision)),
    note: noteSchema,
    recipientName: z.string().trim().min(1, 'Enter the name to print.').max(80).optional(),
    programLabel: z.string().trim().min(1, 'Enter the program label.').max(160).optional(),
    startDate: isoDateSchema.optional(),
    endDate: isoDateSchema.optional(),
    issueDate: isoDateSchema.optional(),
  })
  .refine((value) => value.decision === AdminDecision.ISSUE || value.note.length > 0, {
    message: noteMessage,
    path: ['note'],
  })
  .refine((value) => !value.startDate || !value.endDate || value.endDate >= value.startDate, {
    message: 'The end date must be on or after the start date.',
    path: ['endDate'],
  });
export type AdminDecisionInput = z.input<typeof adminDecisionSchema>;

/** A row in the trainer's queue, their Reviewed list or the admin approval queue. */
export const certificateRequestQueueItemSchema = z.object({
  id: z.uuid(),
  status: z.enum(CERTIFICATE_REQUEST_STATUSES),
  memberId: z.string(),
  kind: z.enum(Object.values(MemberKind)),
  fullName: z.string(),
  recipientName: z.string(),
  photoUrl: z.string().nullable(),
  programLabel: z.string(),
  startDate: isoDateSchema,
  endDate: isoDateSchema,
  submittedAt: z.iso.datetime(),
  statusChangedAt: z.iso.datetime(),
  documentCount: z.number().int(),
  trainer: z.object({ id: z.uuid(), name: z.string() }).nullable(),
  /** Reviewed list: what this trainer decided, and when. */
  decision: z
    .object({ action: z.enum(CERTIFICATE_REQUEST_ACTIONS), at: z.iso.datetime() })
    .nullable(),
});
export type CertificateRequestQueueItem = z.infer<typeof certificateRequestQueueItemSchema>;

export const trainerQueueResponseSchema = z.object({
  requests: z.array(certificateRequestQueueItemSchema),
  reviewedThisMonth: z.number().int(),
});
export type TrainerQueueResponse = z.infer<typeof trainerQueueResponseSchema>;

export const certificateRequestListResponseSchema = z.object({
  requests: z.array(certificateRequestQueueItemSchema),
});
export type CertificateRequestListResponse = z.infer<typeof certificateRequestListResponseSchema>;
