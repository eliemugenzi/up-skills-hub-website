import { z } from 'zod';
import { EDUCATION_LEVELS } from '../leads/index.js';
import { MESSAGE_ATTACHMENT } from '../messages/index.js';
import { PAYMENT_METHODS, EnrolmentStatus } from '../registrations/index.js';

/*
 * Phase 4, PR 5b: I2 My internship (FR-INT-01). What an intern follows:
 * where they study, the stage they're at, their project and deliverables
 * (they upload work; staff approve or ask for changes), their mentor (a
 * Team member), documents and fees. Staff fill it in on the admin
 * trainee page. The certificate comes with later requirements.
 */

export const INTERNSHIP_PROJECT_TITLE_MAX = 120;
export const INTERNSHIP_PROJECT_DESCRIPTION_MAX = 1000;
export const INTERNSHIP_MEETING_MAX = 80;
export const DELIVERABLE_TITLE_MAX = 120;
export const DELIVERABLE_NOTE_MAX = 500;
export const DELIVERABLE_COMMENT_MAX = 500;
export const INTERNSHIP_DELIVERABLES_MAX = 12;
/** Same types and size as message attachments. */
export const DELIVERABLE_FILE = MESSAGE_ATTACHMENT;

export const DeliverableStatus = {
  PENDING: 'PENDING',
  SUBMITTED: 'SUBMITTED',
  APPROVED: 'APPROVED',
  CHANGES_REQUESTED: 'CHANGES_REQUESTED',
} as const;
export type DeliverableStatus = (typeof DeliverableStatus)[keyof typeof DeliverableStatus];

export const DeliverableReview = {
  APPROVED: 'APPROVED',
  CHANGES_REQUESTED: 'CHANGES_REQUESTED',
} as const;
export type DeliverableReview = (typeof DeliverableReview)[keyof typeof DeliverableReview];

export const deliverableSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  dueOn: z.iso.date().nullable(),
  status: z.enum(DeliverableStatus),
  /** The latest submission, if any. */
  submission: z
    .object({
      fileName: z.string(),
      fileSize: z.number().int(),
      /** API path that streams the file to the intern or staff. */
      fileUrl: z.string(),
      note: z.string().nullable(),
      submittedAt: z.iso.datetime(),
    })
    .nullable(),
  review: z.object({ comment: z.string().nullable(), reviewedAt: z.iso.datetime() }).nullable(),
});
export type Deliverable = z.infer<typeof deliverableSchema>;

const feeLineSchema = z.object({
  amountRwf: z.number().int(),
  paidOn: z.iso.date().nullable(),
});

export const myInternshipSchema = z.object({
  enrolmentId: z.uuid(),
  status: z.enum(EnrolmentStatus),
  completedOn: z.iso.date().nullable(),
  institution: z.string().nullable(),
  fieldOfStudy: z.string().nullable(),
  educationLevel: z.enum(EDUCATION_LEVELS).nullable(),
  startedOn: z.iso.date(),
  durationMonths: z.number().int().nullable(),
  /** 1-based; null when staff haven't set one. Stage names are the site's internship steps. */
  stage: z.number().int().nullable(),
  project: z.object({ title: z.string(), description: z.string().nullable() }).nullable(),
  deliverables: z.array(deliverableSchema),
  /**
   * SRD 5.2: the mentor is the trainer assigned to the intern's area. Null
   * while Unassigned ("Your mentor will be assigned soon").
   */
  mentor: z
    .object({
      name: z.string(),
      email: z.string().nullable(),
      nextMeeting: z.string().nullable(),
    })
    .nullable(),
  documents: z.object({
    recommendationLetter: z.boolean(),
    agreementSignedOn: z.iso.date().nullable(),
  }),
  fees: z.object({
    /** Null when the internship level isn't known. */
    programFee: feeLineSchema.nullable(),
    mentorshipFee: feeLineSchema.nullable(),
    registrationFee: feeLineSchema.nullable(),
  }),
});
export type MyInternship = z.infer<typeof myInternshipSchema>;

export const myInternshipResponseSchema = z.object({ internship: myInternshipSchema.nullable() });
export type MyInternshipResponse = z.infer<typeof myInternshipResponseSchema>;

export const submitDeliverableSchema = z.object({
  note: z
    .string()
    .trim()
    .max(DELIVERABLE_NOTE_MAX, `Use at most ${DELIVERABLE_NOTE_MAX} characters.`)
    .optional()
    .transform((value) => value || null),
});
export const deliverableResponseSchema = z.object({ deliverable: deliverableSchema });

// Admin

export const internshipDetailsSchema = z.object({
  levelId: z.uuid().nullable(),
  durationMonths: z.coerce
    .number()
    .int('Use whole months.')
    .min(1, 'Use 1 to 24 months.')
    .max(24, 'Use 1 to 24 months.')
    .nullable(),
  agreementSignedOn: z.iso.date().nullable(),
  nextMeeting: z
    .string()
    .trim()
    .max(INTERNSHIP_MEETING_MAX, `Use at most ${INTERNSHIP_MEETING_MAX} characters.`)
    .transform((value) => value || null)
    .nullable(),
  projectTitle: z
    .string()
    .trim()
    .max(INTERNSHIP_PROJECT_TITLE_MAX, `Use at most ${INTERNSHIP_PROJECT_TITLE_MAX} characters.`)
    .transform((value) => value || null)
    .nullable(),
  projectDescription: z
    .string()
    .trim()
    .max(
      INTERNSHIP_PROJECT_DESCRIPTION_MAX,
      `Use at most ${INTERNSHIP_PROJECT_DESCRIPTION_MAX} characters.`,
    )
    .transform((value) => value || null)
    .nullable(),
});
export type InternshipDetailsInput = z.input<typeof internshipDetailsSchema>;

export const deliverableInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Write a title.')
    .max(DELIVERABLE_TITLE_MAX, `Use at most ${DELIVERABLE_TITLE_MAX} characters.`),
  dueOn: z.iso.date('Enter a date.').nullable(),
});
export type DeliverableInput = z.input<typeof deliverableInputSchema>;

export const reviewDeliverableSchema = z
  .object({
    decision: z.enum(DeliverableReview, 'Choose a decision.'),
    comment: z
      .string()
      .trim()
      .max(DELIVERABLE_COMMENT_MAX, `Use at most ${DELIVERABLE_COMMENT_MAX} characters.`)
      .transform((value) => value || null)
      .nullable(),
  })
  .superRefine((value, ctx) => {
    if (value.decision === DeliverableReview.CHANGES_REQUESTED && !value.comment) {
      ctx.addIssue({ code: 'custom', path: ['comment'], message: 'Say what needs to change.' });
    }
  });
export type ReviewDeliverableInput = z.input<typeof reviewDeliverableSchema>;

export const recordMentorshipFeeSchema = z
  .object({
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
export type RecordMentorshipFeeInput = z.input<typeof recordMentorshipFeeSchema>;

export const adminInternRecordSchema = z.object({
  enrolmentId: z.uuid(),
  startedOn: z.iso.date(),
  details: z.object({
    levelId: z.uuid().nullable(),
    durationMonths: z.number().int().nullable(),
    agreementSignedOn: z.iso.date().nullable(),
    nextMeeting: z.string().nullable(),
    projectTitle: z.string().nullable(),
    projectDescription: z.string().nullable(),
  }),
  /** Choices for the form. */
  levels: z.array(
    z.object({
      id: z.uuid(),
      level: z.string(),
      programFee: z.number().int(),
      mentorshipFee: z.number().int(),
    }),
  ),
  /** SRD 5.2: the trainer for the intern's area, changed from the Trainer card. */
  mentor: z.object({ id: z.uuid(), name: z.string() }).nullable(),
  deliverables: z.array(deliverableSchema),
  mentorshipFee: z
    .object({
      amountRwf: z.number().int(),
      payment: z
        .object({
          id: z.uuid(),
          amountRwf: z.number().int(),
          method: z.enum(PAYMENT_METHODS),
          reference: z.string().nullable(),
          paidOn: z.iso.date(),
        })
        .nullable(),
    })
    .nullable(),
});
export type AdminInternRecord = z.infer<typeof adminInternRecordSchema>;
export const adminInternRecordResponseSchema = z.object({ internship: adminInternRecordSchema });
