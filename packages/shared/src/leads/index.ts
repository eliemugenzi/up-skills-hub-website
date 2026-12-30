import countries from 'i18n-iso-countries';
import {
  isSupportedCountry,
  isValidPhoneNumber,
  parsePhoneNumberFromString,
} from 'libphonenumber-js';
import { z } from 'zod';
import { COURSE_MODES } from '../content/index.js';

/**
 * Public lead forms (FR-CRD-05, FR-INT-03, FR-SRV-02, FR-CNT-02). The same
 * schemas validate the form in the browser and the request in the API.
 */

const trimmed = (max: number) => z.string().trim().max(max);
const requiredText = (max: number, message: string) => trimmed(max).min(1, message);

const RWANDA_PHONE_MESSAGE = 'Enter a Rwandan mobile number, e.g. 078 123 4567';

/** Rwandan mobile number: 07X XXX XXXX, with or without +250. Spaces are ignored. */
export const rwandaPhoneSchema = z
  .string()
  .transform((value) => value.replace(/[\s-]/g, ''))
  .pipe(z.string().regex(/^(\+?250|0)?7[2389]\d{7}$/, RWANDA_PHONE_MESSAGE));

/**
 * A stored phone number for display: "0788412900" becomes "+250 788 412 900".
 * Numbers without a country code are read as Rwandan; anything that cannot be
 * parsed is shown as it was stored.
 */
export function formatPhone(value: string): string {
  const parsed = parsePhoneNumberFromString(value, 'RW');
  return parsed?.isValid() ? parsed.formatInternational() : value;
}

/**
 * A phone number as it is stored: the full international form, e.g.
 * "0788 412 900" becomes "+250788412900" and a Brazilian "11 91234-5678"
 * with country BR becomes "+5511912345678". `country` is the country the
 * number was checked against (Rwanda by default); a number already starting
 * with + keeps its own country code. Anything that cannot be parsed is kept
 * as typed (trimmed).
 */
export function toInternationalPhone(value: string, country = 'RW'): string {
  const trimmed = value.trim();
  const region = isSupportedCountry(country) ? country : 'RW';
  const parsed = parsePhoneNumberFromString(trimmed, region);
  return parsed?.isValid() ? parsed.number : trimmed;
}

/** Rwanda Law N° 058/2021: every form that collects personal data asks for consent. */
export const consentSchema = z.literal(true, {
  error: 'Please agree so we can process your details.',
});

const emailSchema = z.email('Enter a valid email address.');

/** A calendar date from an <input type="date">: YYYY-MM-DD. */
export const isoDateSchema = z.iso.date('Choose a date.');

export const EDUCATION_LEVELS = ['SECONDARY', 'UNIVERSITY', 'GRADUATE', 'OTHER'] as const;
export const GENDERS = ['FEMALE', 'MALE'] as const;
/**
 * SRD 5.1 / FR-INT-04: the internship area an intern joins. The value is
 * also the code in their Intern ID and certificate ID (OF to be confirmed, Q19).
 */
export const INTERNSHIP_TRACKS = ['ICT', 'BM', 'OF'] as const;
export type InternshipTrack = (typeof INTERNSHIP_TRACKS)[number];
export const internshipTrackSchema = z.enum(INTERNSHIP_TRACKS, 'Choose your internship area.');
/**
 * Every country, as ISO 3166-1 alpha-2 codes (RW, KE…), from the
 * i18n-iso-countries package rather than a hand-kept list.
 */
export const COUNTRY_CODES: readonly string[] = Object.keys(countries.getAlpha2Codes());
export const countryCodeSchema = z
  .string()
  .refine((code) => COUNTRY_CODES.includes(code), 'Choose your country.');

/**
 * A phone number for the applicant's country: Rwandan numbers follow
 * rwandaPhoneSchema; any other country's number must be valid for that
 * country (local or international format), checked with libphonenumber-js.
 */
export function isValidApplicantPhone(phone: string, country: string): boolean {
  if (country === 'RW') return rwandaPhoneSchema.safeParse(phone).success;
  return isSupportedCountry(country)
    ? isValidPhoneNumber(phone, country)
    : isValidPhoneNumber(phone);
}
export const REFERRAL_SOURCES = ['WHATSAPP', 'SOCIAL', 'FLYER', 'WEBSITE', 'ADS'] as const;

const slugSchema = z.string().regex(/^[a-z0-9-]+$/);
const MODE_MESSAGE = 'Choose onsite or online.';
const learningModeSchema = z.enum(COURSE_MODES, MODE_MESSAGE);

/** A chosen program with the applicant's preferred way to follow it (onsite or online). */
export const programChoiceSchema = z.object({ slug: slugSchema, mode: learningModeSchema });
export type ProgramChoice = z.infer<typeof programChoiceSchema>;

/**
 * P4 registration (FR-CRD-05, FR-INT-03, revised by the client): one form for
 * trainees and interns, in four steps (what to learn, about you, education,
 * payment and confirm). Applicants pick one or more programs, an optional
 * language level or exam course, and/or the Academic Internship, choosing
 * onsite or online for each program and for the language course. Files are
 * checked separately: the optional payment screenshot (PAYMENT_PROOF_UPLOAD)
 * and, for interns, the optional recommendation letter (RECOMMENDATION_LETTER_UPLOAD).
 */
export const registrationSchema = z
  .object({
    // Step 1: what to learn
    programs: z
      .array(programChoiceSchema)
      .max(10)
      .refine(
        (choices) => new Set(choices.map((c) => c.slug)).size === choices.length,
        'Each program can be chosen once.',
      ),
    /** Optional language level or exam preparation course; empty when none. */
    languageSlug: z.union([slugSchema, z.literal('')]).optional(),
    /** Onsite or online for the language course; needed only when one is chosen. */
    languageMode: learningModeSchema.optional(),
    academicInternship: z.boolean(),
    /** Required with the internship: ICT & Technology, Business & Management or Other Fields. */
    internshipTrack: internshipTrackSchema.nullish(),
    // Step 2: about you
    fullName: requiredText(120, 'Enter your full name.'),
    email: emailSchema,
    /** Checked against the country below (isValidApplicantPhone). */
    phone: requiredText(30, 'Enter your phone number.'),
    gender: z.enum(GENDERS, 'Choose your gender.'),
    country: countryCodeSchema,
    homeAddress: requiredText(200, 'Enter your home address.'),
    // Step 3: education
    institution: requiredText(160, 'Enter your school, university or workplace.'),
    fieldOfStudy: requiredText(120, 'Enter your department or field of study.'),
    educationLevel: z.enum(EDUCATION_LEVELS, 'Choose your level.'),
    hasLaptop: z.boolean(),
    // Step 4: payment and confirm
    /** Unanswered radios arrive as null from the form. */
    referralSource: z.enum(REFERRAL_SOURCES).nullable().optional(),
    message: trimmed(1000).optional(),
    /** The registration and program fees are required and non-refundable. */
    feeTerms: z.literal(true, { error: 'Please confirm to submit your registration.' }),
    consent: consentSchema,
  })
  .refine((v) => isValidApplicantPhone(v.phone, v.country), {
    path: ['phone'],
    error: (issue) =>
      (issue.input as { country?: string }).country === 'RW'
        ? RWANDA_PHONE_MESSAGE
        : 'Enter a valid phone number for the country you chose.',
    // Runs as soon as the phone and country themselves are valid, even while
    // later steps are still empty, so step 2 can show the error.
    when: ({ issues }) =>
      !issues.some((issue) => issue.path?.[0] === 'phone' || issue.path?.[0] === 'country'),
  })
  .refine((v) => !v.languageSlug || v.languageMode !== undefined, {
    path: ['languageMode'],
    message: MODE_MESSAGE,
    // Checked as soon as the language fields are valid, even while later steps are empty.
    when: ({ issues }) =>
      !issues.some((issue) => ['languageSlug', 'languageMode'].includes(String(issue.path?.[0]))),
  })
  .refine((v) => v.programs.length > 0 || Boolean(v.languageSlug) || v.academicInternship, {
    path: ['programs'],
    message: 'Choose at least one program, a language course or the internship track.',
  })
  .refine((v) => !v.academicInternship || Boolean(v.internshipTrack), {
    path: ['internshipTrack'],
    message: 'Choose your internship area.',
    when: ({ issues }) =>
      !issues.some((issue) =>
        ['academicInternship', 'internshipTrack'].includes(String(issue.path?.[0])),
      ),
  });
export type RegistrationInput = z.infer<typeof registrationSchema>;

/** P4: the optional payment screenshot is a PNG, JPG or PDF of at most 5 MB. */
export const PAYMENT_PROOF_UPLOAD = {
  mimeTypes: ['image/png', 'image/jpeg', 'application/pdf'],
  maxBytes: 5 * 1024 * 1024,
} as const;

/**
 * The real type of an uploaded file from its first bytes, whatever name or
 * type the browser declared: PNG, JPEG or PDF, else null. Servers check every
 * upload with this (8 bytes are enough).
 */
export function detectUploadType(
  head: Uint8Array,
): 'image/png' | 'image/jpeg' | 'application/pdf' | null {
  const starts = (bytes: number[]) => bytes.every((byte, index) => head[index] === byte);
  if (starts([0x89, 0x50, 0x4e, 0x47])) return 'image/png';
  if (starts([0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (starts([0x25, 0x50, 0x44, 0x46, 0x2d])) return 'application/pdf'; // %PDF-
  return null;
}

/** FR-INT-03: an intern's recommendation letter is a PDF of at most 5 MB. */
export const RECOMMENDATION_LETTER_UPLOAD = {
  mimeTypes: ['application/pdf'],
  maxBytes: 5 * 1024 * 1024,
} as const;

export const serviceRequestSchema = z.object({
  fullName: requiredText(120, 'Enter your full name.'),
  organisation: trimmed(160).optional(),
  phone: rwandaPhoneSchema,
  email: emailSchema,
  serviceSlug: z
    .string()
    .min(1, 'Choose a service.')
    .max(80)
    .regex(/^[a-z0-9-]+$/, 'Choose a service.'),
  description: requiredText(2000, 'Tell us what you need.'),
  /** Approximate budget in whole RWF. */
  budget: z.number().int().positive().optional(),
  consent: consentSchema,
});
export type ServiceRequestInput = z.infer<typeof serviceRequestSchema>;

export const contactMessageSchema = z.object({
  fullName: requiredText(120, 'Enter your name.'),
  email: emailSchema,
  phone: rwandaPhoneSchema.optional(),
  subject: requiredText(160, 'Enter a subject.'),
  message: requiredText(2000, 'Write your message.'),
  consent: consentSchema,
});
export type ContactMessageInput = z.infer<typeof contactMessageSchema>;

/**
 * Name of the hidden honeypot field on public forms (FR-CNT-02). People never
 * see it; bots fill it in. A filled honeypot is accepted silently and dropped.
 */
export const HONEYPOT_FIELD = 'website';
