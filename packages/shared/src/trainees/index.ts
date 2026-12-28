import { isValidPhoneNumber } from 'libphonenumber-js';
import { z } from 'zod';
import { COURSE_MODES } from '../content/index.js';
import { MemberKind } from '../auth/index.js';
import { INTERNSHIP_TRACKS, programChoiceSchema, rwandaPhoneSchema } from '../leads/index.js';
import { assignmentSummarySchema, trainerAssignmentViewSchema } from '../trainers/index.js';
import {
  EnrolmentStatus,
  registrationPaymentSchema,
  registrationStatusSchema,
} from '../registrations/index.js';

/**
 * Ad2 Trainees & Interns (FR-ADM-01): the accounts trainees and interns sign
 * in with (FR-AUTH-01/02). Admins list, create (from a registration, by hand
 * or from a CSV file), edit, reset passwords, deactivate and mark programs
 * completed, which is the trainee's badge.
 */

/** What the Admin sees: the user's status plus whether the first password is still in use. */
export const TraineeAccountStatus = {
  ACTIVE: 'ACTIVE',
  MUST_CHANGE_PASSWORD: 'MUST_CHANGE_PASSWORD',
  DEACTIVATED: 'DEACTIVATED',
} as const;
export type TraineeAccountStatus = (typeof TraineeAccountStatus)[keyof typeof TraineeAccountStatus];
export const TRAINEE_ACCOUNT_STATUSES = Object.values(TraineeAccountStatus);
export const traineeAccountStatusSchema = z.enum(TraineeAccountStatus);

export const TRAINEES_PAGE_SIZE = 25;

const trimmed = (max: number) => z.string().trim().max(max);
const requiredText = (max: number, message: string) => trimmed(max).min(1, message);

const STAFF_PHONE_MESSAGE =
  'Enter a Rwandan mobile number, or an international number starting with +.';

/** A number staff type in: Rwandan (07X XXX XXXX, +250…) or any valid international number. */
export const staffPhoneSchema = z
  .string()
  .trim()
  .max(30)
  .refine(
    (value) =>
      rwandaPhoneSchema.safeParse(value).success ||
      (value.startsWith('+') && isValidPhoneNumber(value)),
    STAFF_PHONE_MESSAGE,
  );

export const traineeListQuerySchema = z.object({
  kind: z.enum(MemberKind).optional(),
  status: traineeAccountStatusSchema.optional(),
  /** Program slug: people enrolled in it. */
  program: z
    .string()
    .regex(/^[a-z0-9-]+$/)
    .optional(),
  q: z.string().trim().max(100).optional(),
  /** FR-TRA-04: a trainer's id, or UNASSIGNED for people with a program that has none. */
  trainer: z.union([z.uuid(), z.literal('UNASSIGNED')]).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
export type TraineeListQuery = Omit<z.input<typeof traineeListQuerySchema>, 'page'> & {
  page?: number;
};

export const traineeSummarySchema = z.object({
  id: z.uuid(),
  memberId: z.string(),
  kind: z.enum(MemberKind),
  fullName: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  status: traineeAccountStatusSchema,
  /** Names of the programs they are enrolled in, first chosen first. */
  programs: z.array(z.string()),
  /** SRD 5.2: the trainer of each of their programs (or of the intern's area). */
  trainers: z.array(assignmentSummarySchema),
  createdAt: z.iso.datetime(),
  lastLoginAt: z.iso.datetime().nullable(),
});
export type TraineeSummary = z.infer<typeof traineeSummarySchema>;

export const traineeListResponseSchema = z.object({
  trainees: z.array(traineeSummarySchema),
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
  /** Accounts that are not deactivated, for the header ("214 active"). */
  activeCount: z.number().int(),
  /** FR-TRA-04: active accounts with at least one program that has no trainer. */
  unassignedCount: z.number().int(),
});
export type TraineeListResponse = z.infer<typeof traineeListResponseSchema>;

export const enrolmentViewSchema = z.object({
  id: z.uuid(),
  programSlug: z.string(),
  programName: z.string(),
  optionLabel: z.string().nullable(),
  mode: z.enum(COURSE_MODES).nullable(),
  status: z.enum(EnrolmentStatus),
  /** The badge: the date the program was completed (YYYY-MM-DD). */
  completedOn: z.iso.date().nullable(),
  /** True for the Academic Internship, whose stages an admin moves along. */
  internship: z.boolean(),
  /** The intern's area (ICT, BM, OF); null for training programs. */
  internshipTrack: z.enum(INTERNSHIP_TRACKS).nullable(),
  /** Internship stage, 1 = the first step of the internship journey; null when not set. */
  stage: z.number().int().nullable(),
  createdAt: z.iso.datetime(),
});
export type EnrolmentView = z.infer<typeof enrolmentViewSchema>;

export const traineeRegistrationViewSchema = z.object({
  id: z.uuid(),
  status: registrationStatusSchema,
  createdAt: z.iso.datetime(),
  choices: z.array(z.string()),
  payment: registrationPaymentSchema.nullable(),
});

export const traineeActivitySchema = z.object({
  id: z.string(),
  /** An audit action such as "trainee.reset_password", or "auth.last_login". */
  action: z.string(),
  at: z.iso.datetime(),
  actor: z.string().nullable(),
  /** Short facts for the line, e.g. the member ID or the program name. */
  detail: z.string().nullable(),
});
export type TraineeActivity = z.infer<typeof traineeActivitySchema>;

export const traineeDetailSchema = traineeSummarySchema.extend({
  /** FR-ID-05: the ID issued before SRD 5.1; it still signs in. */
  legacyMemberId: z.string().nullable(),
  enrolments: z.array(enrolmentViewSchema),
  /** SRD 5.2: trainer per program with the assignment history (FR-TRA-07). */
  assignments: z.array(trainerAssignmentViewSchema),
  registrations: z.array(traineeRegistrationViewSchema),
  activity: z.array(traineeActivitySchema),
});
export type TraineeDetail = z.infer<typeof traineeDetailSchema>;

export const traineeDetailResponseSchema = z.object({ trainee: traineeDetailSchema });

/**
 * Manual creation (the "Manual" tab): for people who signed up in person or
 * by phone. The same program rules as the website registration.
 */
export const createTraineeSchema = z
  .object({
    fullName: requiredText(120, 'Enter the full name.'),
    email: z.email('Enter a valid email address.'),
    phone: staffPhoneSchema,
    programs: z
      .array(programChoiceSchema)
      .max(10)
      .refine(
        (choices) => new Set(choices.map((c) => c.slug)).size === choices.length,
        'Each program can be chosen once.',
      ),
    languageSlug: z.union([z.string().regex(/^[a-z0-9-]+$/), z.literal('')]).optional(),
    languageMode: z.enum(COURSE_MODES, 'Choose onsite or online.').optional(),
    /** Interns join the Academic Internship and get an Intern ID. */
    academicInternship: z.boolean(),
    /** Required with the internship (SRD 5.1): the code in the Intern ID. */
    internshipTrack: z.enum(INTERNSHIP_TRACKS, 'Choose the internship area.').nullish(),
  })
  .refine((v) => !v.academicInternship || Boolean(v.internshipTrack), {
    path: ['internshipTrack'],
    message: 'Choose the internship area.',
  })
  .refine((v) => !v.languageSlug || v.languageMode !== undefined, {
    path: ['languageMode'],
    message: 'Choose onsite or online.',
  })
  .refine((v) => v.programs.length > 0 || Boolean(v.languageSlug) || v.academicInternship, {
    path: ['programs'],
    message: 'Choose at least one program, a language course or the internship.',
  });
export type CreateTraineeInput = z.infer<typeof createTraineeSchema>;

export const createTraineeResponseSchema = z.object({
  id: z.uuid(),
  memberId: z.string(),
});

export const updateTraineeSchema = z.object({
  fullName: requiredText(120, 'Enter the full name.'),
  email: z.email('Enter a valid email address.'),
  phone: staffPhoneSchema,
});
export type UpdateTraineeInput = z.infer<typeof updateTraineeSchema>;

export const TraineeBulkAction = {
  DEACTIVATE: 'DEACTIVATE',
  REACTIVATE: 'REACTIVATE',
  RESEND_LOGIN: 'RESEND_LOGIN',
} as const;
export type TraineeBulkAction = (typeof TraineeBulkAction)[keyof typeof TraineeBulkAction];

export const TRAINEE_BULK_MAX = 100;

export const traineeBulkSchema = z.object({
  action: z.enum(TraineeBulkAction),
  ids: z
    .array(z.uuid())
    .min(1, 'Select at least one person.')
    .max(TRAINEE_BULK_MAX, `Select at most ${TRAINEE_BULK_MAX} people at a time.`),
});
export type TraineeBulkInput = z.infer<typeof traineeBulkSchema>;

export const traineeBulkResponseSchema = z.object({
  /** Accounts changed. */
  done: z.number().int(),
  /** Already in that state, or not found. */
  skipped: z.number().int(),
});
export type TraineeBulkResponse = z.infer<typeof traineeBulkResponseSchema>;

/** Marking a program completed gives the trainee its badge. */
export const completeEnrolmentSchema = z.object({
  completedOn: z.iso.date('Choose the completion date.'),
});

/**
 * Upper bound for an internship stage. The stage names are the internship
 * steps in the site content (seven today), which the Admin can edit, so the
 * API only checks this bound and the web shows the steps that exist.
 */
export const INTERNSHIP_STAGE_MAX = 12;

/** Ad2: move an intern to a stage of the internship, or clear it (null). */
export const setInternshipStageSchema = z.object({
  stage: z
    .number()
    .int()
    .min(1, 'Choose a stage.')
    .max(INTERNSHIP_STAGE_MAX, 'Choose a stage.')
    .nullable(),
});
export type SetInternshipStageInput = z.infer<typeof setInternshipStageSchema>;

/**
 * CSV import (FR-ADM-01 bulk creation). Columns, by header name:
 * full_name, email, phone, kind (TRAINEE or INTERN), programs (names or
 * slugs separated by ";"), mode (ONSITE or ONLINE, for every program).
 * internship_area (ICT, BM or OF) is required for interns, so files saved
 * from the older template without it still load for trainees.
 */
export const TRAINEE_IMPORT_COLUMNS = [
  'full_name',
  'email',
  'phone',
  'kind',
  'programs',
  'mode',
] as const;
export const TRAINEE_IMPORT_OPTIONAL_COLUMNS = ['internship_area'] as const;
export const TRAINEE_IMPORT_MAX_ROWS = 300;
export const TRAINEE_IMPORT_MAX_BYTES = 512 * 1024;

export const traineeImportRowSchema = z.object({
  /** Line number in the file, the header being line 1. */
  line: z.number().int(),
  fullName: z.string(),
  email: z.string(),
  kind: z.enum(MemberKind).nullable(),
  programs: z.array(z.string()),
  errors: z.array(z.string()),
  /** Set once the account is created. */
  memberId: z.string().nullable(),
});
export type TraineeImportRow = z.infer<typeof traineeImportRowSchema>;

export const traineeImportResponseSchema = z.object({
  /** True when nothing was created (a preview, or a file with errors). */
  dryRun: z.boolean(),
  rows: z.array(traineeImportRowSchema),
  /** Problems with the file itself (missing columns, too many rows). */
  fileErrors: z.array(z.string()),
  created: z.number().int(),
});
export type TraineeImportResponse = z.infer<typeof traineeImportResponseSchema>;
