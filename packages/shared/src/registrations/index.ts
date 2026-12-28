import { z } from 'zod';
import { MemberKind } from '../auth/index.js';
import { courseModeSchema, paymentFrequencySchema, rwfAmountSchema } from '../content/index.js';
import { EDUCATION_LEVELS, GENDERS, INTERNSHIP_TRACKS, REFERRAL_SOURCES } from '../leads/index.js';
import { trainerPickSchema, trainerPlanItemSchema } from '../trainers/index.js';

/**
 * Saved registrations (FR-CRD-05, FR-INT-03, FR-ADM-07) and the programs a
 * trainee or intern is enrolled in. Applicants register on the public form;
 * an Admin then creates their account from the registration, which copies
 * the chosen programs and modes into enrolments (FR-ADM-01).
 */

/**
 * FR-ADM-07, as the Admin registrations design (Ad7) works: a registration is
 * New until the registration fee is recorded, then Payment received; the
 * Admin confirms it, then creates the account from it. It can be cancelled
 * at any point before the account exists. The allowed moves live in the
 * API's registrations module.
 */
export const RegistrationStatus = {
  NEW: 'NEW',
  PAYMENT_RECEIVED: 'PAYMENT_RECEIVED',
  CONFIRMED: 'CONFIRMED',
  ACCOUNT_CREATED: 'ACCOUNT_CREATED',
  CANCELLED: 'CANCELLED',
} as const;
export type RegistrationStatus = (typeof RegistrationStatus)[keyof typeof RegistrationStatus];
export const registrationStatusSchema = z.enum(RegistrationStatus);

/** A program an enrolment or registration choice is for. */
export const EnrolmentStatus = {
  ACTIVE: 'ACTIVE',
  COMPLETED: 'COMPLETED',
  WITHDRAWN: 'WITHDRAWN',
} as const;
export type EnrolmentStatus = (typeof EnrolmentStatus)[keyof typeof EnrolmentStatus];

/**
 * One thing an applicant chose: a program, a language level or exam course
 * (`option…`), or the Academic Internship. The fee and how it is paid are
 * copied from the program when the registration is made, so a later price
 * change does not alter what the applicant was shown. The internship has no
 * mode and no single fee (each level has its own fees).
 */
export const registrationChoiceSchema = z.object({
  programSlug: z.string(),
  programName: z.string(),
  optionSlug: z.string().nullable(),
  optionLabel: z.string().nullable(),
  mode: courseModeSchema.nullable(),
  fee: rwfAmountSchema.nullable(),
  paymentFrequency: paymentFrequencySchema.nullable(),
});
export type RegistrationChoice = z.infer<typeof registrationChoiceSchema>;

/** How a fee was paid (recorded by an Admin; no card data is ever stored). */
export const PAYMENT_METHODS = ['MTN_MOMO', 'AIRTEL_MONEY', 'CASH', 'BANK'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const registrationPaymentSchema = z.object({
  amount: rwfAmountSchema,
  method: z.enum(PAYMENT_METHODS),
  reference: z.string().nullable(),
  /** YYYY-MM-DD. */
  paidOn: z.iso.date(),
  recordedAt: z.iso.datetime(),
  /** Who recorded it, for the activity trail. */
  recordedBy: z.string(),
});
export type RegistrationPayment = z.infer<typeof registrationPaymentSchema>;

export const storedFileSchema = z.object({
  contentType: z.enum(['image/png', 'image/jpeg', 'application/pdf']),
});

/** A row in the Admin's registrations inbox. */
export const registrationSummarySchema = z.object({
  id: z.uuid(),
  status: registrationStatusSchema,
  createdAt: z.iso.datetime(),
  fullName: z.string(),
  email: z.string(),
  phone: z.string(),
  /** INTERN when the Academic Internship was chosen, else TRAINEE. */
  track: z.enum(MemberKind),
  choices: z.array(registrationChoiceSchema),
  /** The trainee or intern ID once an account has been created from it. */
  memberId: z.string().nullable(),
  /** Whether the applicant uploaded a payment screenshot or receipt. */
  hasPaymentProof: z.boolean(),
});
export type RegistrationSummary = z.infer<typeof registrationSummarySchema>;

export const registrationDetailSchema = registrationSummarySchema.extend({
  gender: z.enum(GENDERS),
  country: z.string(),
  homeAddress: z.string(),
  institution: z.string(),
  fieldOfStudy: z.string(),
  /** The internship area the applicant chose; null for training or older registrations. */
  internshipTrack: z.enum(INTERNSHIP_TRACKS).nullable(),
  /**
   * FR-ID-01: the ID the account would get if it were created now, shown
   * before confirming. Null once an account exists, or when no code is known.
   */
  nextMemberId: z.string().nullable(),
  /**
   * FR-TRA-02: a suggested trainer per program (or the intern's area) for
   * the account about to be created. Empty once an account exists.
   */
  trainerPlan: z.array(trainerPlanItemSchema),
  educationLevel: z.enum(EDUCATION_LEVELS),
  hasLaptop: z.boolean(),
  referralSource: z.enum(REFERRAL_SOURCES).nullable(),
  message: z.string().nullable(),
  /** When the applicant agreed to data processing (Rwanda Law N° 058/2021). */
  consentAt: z.iso.datetime(),
  /** The stored files, with their type; read them from GET …/files/:field. */
  files: z.object({
    paymentProof: storedFileSchema.nullable(),
    recommendationLetter: storedFileSchema.nullable(),
  }),
  /** The registration fee payment, once an Admin recorded it. */
  payment: registrationPaymentSchema.nullable(),
  /** Staff-only notes (cohort placement, follow-up calls…). */
  internalNotes: z.string().nullable(),
});
export type RegistrationDetail = z.infer<typeof registrationDetailSchema>;

export const REGISTRATION_SEARCH_MAX = 100;

export const registrationListQuerySchema = z.object({
  status: registrationStatusSchema.optional(),
  /** TRAINEE: training registrations; INTERN: the Academic Internship. */
  track: z.enum(MemberKind).optional(),
  /** Matches the name, email, phone or a chosen program. */
  q: z.string().trim().max(REGISTRATION_SEARCH_MAX).optional(),
});
export type RegistrationListQuery = z.infer<typeof registrationListQuerySchema>;

/** How many registrations are in each status, for the tabs and the sidebar. */
export const registrationCountsSchema = z.object(
  Object.fromEntries(
    Object.values(RegistrationStatus).map((status) => [status, z.number().int().nonnegative()]),
  ) as Record<RegistrationStatus, z.ZodNumber>,
);
export type RegistrationCounts = z.infer<typeof registrationCountsSchema>;

export const registrationListResponseSchema = z.object({
  registrations: z.array(registrationSummarySchema),
  counts: registrationCountsSchema,
});
export const registrationCountsResponseSchema = z.object({ counts: registrationCountsSchema });

/** POST /api/admin/registrations/:id/payment: the registration fee as the Admin saw it paid. */
export const recordRegistrationPaymentSchema = z
  .object({
    amount: rwfAmountSchema.min(1, 'Enter the amount paid.').max(10_000_000),
    method: z.enum(PAYMENT_METHODS),
    /** The MoMo, Airtel Money or bank reference; required for those methods. */
    reference: z.string().trim().max(60).nullish(),
    /** The day it was paid, YYYY-MM-DD; never in the future. */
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
    // A day ahead of UTC still allows "today" in Kigali (UTC+2).
    const latest = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    if (value.paidOn > latest) {
      ctx.addIssue({
        code: 'custom',
        path: ['paidOn'],
        message: 'The date cannot be in the future.',
      });
    }
  });
export type RecordRegistrationPaymentInput = z.infer<typeof recordRegistrationPaymentSchema>;

export const cancelRegistrationSchema = z.object({
  reason: z.string().trim().max(500).nullish(),
});
export type CancelRegistrationInput = z.infer<typeof cancelRegistrationSchema>;

export const REGISTRATION_NOTES_MAX = 2000;
export const registrationNotesSchema = z.object({
  notes: z.string().trim().max(REGISTRATION_NOTES_MAX),
});
export type RegistrationNotesInput = z.infer<typeof registrationNotesSchema>;
export const registrationDetailResponseSchema = z.object({
  registration: registrationDetailSchema,
});

/**
 * POST /api/admin/registrations/:id/trainee. `created` is false when the
 * applicant already had a trainee account (same email): the programs were
 * added to it instead.
 */
/**
 * POST /api/admin/registrations/:id/trainee body: the Admin may set or
 * correct the internship area before the Intern ID is generated.
 */
export const enrolFromRegistrationSchema = z
  .object({
    internshipTrack: z.enum(INTERNSHIP_TRACKS).nullish(),
    /** FR-TRA-02: the trainer per program; a program left out gets the suggestion. */
    trainers: z.array(trainerPickSchema).max(20).optional(),
  })
  // No body at all is fine: the area saved on the registration and the suggested trainers are used.
  .default({});
export type EnrolFromRegistrationInput = z.infer<typeof enrolFromRegistrationSchema>;

export const enrolFromRegistrationResponseSchema = z.object({
  memberId: z.string(),
  created: z.boolean(),
  enrolments: z.number().int().nonnegative(),
});
export type EnrolFromRegistrationResponse = z.infer<typeof enrolFromRegistrationResponseSchema>;

/** Names of the two optional files sent with a registration (multipart fields). */
export const REGISTRATION_FILE_FIELDS = ['paymentProof', 'recommendationLetter'] as const;
export type RegistrationFileField = (typeof REGISTRATION_FILE_FIELDS)[number];
export const registrationFileFieldSchema = z.enum(REGISTRATION_FILE_FIELDS);
