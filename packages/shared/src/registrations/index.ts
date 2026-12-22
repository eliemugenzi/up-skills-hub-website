import { z } from 'zod';
import { MemberKind } from '../auth/index.js';
import { courseModeSchema, paymentFrequencySchema, rwfAmountSchema } from '../content/index.js';
import { EDUCATION_LEVELS, GENDERS, REFERRAL_SOURCES } from '../leads/index.js';

/**
 * Saved registrations (FR-CRD-05, FR-INT-03, FR-ADM-07) and the programs a
 * trainee or intern is enrolled in. Applicants register on the public form;
 * an Admin then creates their account from the registration, which copies
 * the chosen programs and modes into enrolments (FR-ADM-01).
 */

/** FR-ADM-07: every lead is New, In progress or Closed. */
export const RegistrationStatus = {
  NEW: 'NEW',
  IN_PROGRESS: 'IN_PROGRESS',
  CLOSED: 'CLOSED',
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
});
export type RegistrationSummary = z.infer<typeof registrationSummarySchema>;

export const registrationDetailSchema = registrationSummarySchema.extend({
  gender: z.enum(GENDERS),
  country: z.string(),
  homeAddress: z.string(),
  institution: z.string(),
  fieldOfStudy: z.string(),
  educationLevel: z.enum(EDUCATION_LEVELS),
  hasLaptop: z.boolean(),
  referralSource: z.enum(REFERRAL_SOURCES).nullable(),
  message: z.string().nullable(),
  /** When the applicant agreed to data processing (Rwanda Law N° 058/2021). */
  consentAt: z.iso.datetime(),
  files: z.object({ paymentProof: z.boolean(), recommendationLetter: z.boolean() }),
});
export type RegistrationDetail = z.infer<typeof registrationDetailSchema>;

export const registrationListQuerySchema = z.object({
  status: registrationStatusSchema.optional(),
});
export type RegistrationListQuery = z.infer<typeof registrationListQuerySchema>;

export const registrationListResponseSchema = z.object({
  registrations: z.array(registrationSummarySchema),
});
export const registrationDetailResponseSchema = z.object({
  registration: registrationDetailSchema,
});

/**
 * POST /api/admin/registrations/:id/trainee. `created` is false when the
 * applicant already had a trainee account (same email): the programs were
 * added to it instead.
 */
export const enrolFromRegistrationResponseSchema = z.object({
  memberId: z.string(),
  created: z.boolean(),
  enrolments: z.number().int().nonnegative(),
});
export type EnrolFromRegistrationResponse = z.infer<typeof enrolFromRegistrationResponseSchema>;

/** Names of the two optional files sent with a registration (multipart fields). */
export const REGISTRATION_FILE_FIELDS = ['paymentProof', 'recommendationLetter'] as const;
export type RegistrationFileField = (typeof REGISTRATION_FILE_FIELDS)[number];
