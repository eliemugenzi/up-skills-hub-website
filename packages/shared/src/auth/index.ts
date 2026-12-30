import { z } from 'zod';
import { Role } from '../enums/index.js';
import { consentSchema, rwandaPhoneSchema } from '../leads/index.js';

/**
 * Authentication and account schemas (SRD §5, FR-AUTH-01..11). The same
 * schemas validate the forms in the browser and the requests in the API.
 */

/**
 * Cookie names set by the API. The web app only checks that they exist (to
 * redirect logged-out users, or to refresh an expired access token); the API
 * verifies them.
 */
export const AUTH_COOKIES = {
  ACCESS_TOKEN: 'ush_access',
  REFRESH_TOKEN: 'ush_refresh',
} as const;

/**
 * SRD 5.1 (FR-ID-01..06): Trainee and Intern IDs are
 * USH-{YEAR}-{TRA|INT}-{CODE}-{NNNNNN}, e.g. USH-2026-TRA-FD-000500 or
 * USH-2026-INT-ICT-000500. CODE is the program's code (or the internship
 * track); the number is one count shared by all types, codes and years.
 */
export const MEMBER_ID_PATTERN = /^USH-\d{4}-(TRA|INT)-[A-Z]{2,4}-(\d{4}|\d{6})$/;

/**
 * Decided 30 Dec 2026: numbers have 6 digits and start at 500, because people
 * already hold Trainee IDs issued before the system. One count is shared by
 * every type, code and year, so the number is unique on its own (the year in
 * the ID is when the account was made). The first new-format IDs, 4 digits
 * below 500, stay valid.
 */
export const FIRST_MEMBER_NUMBER = 500;
export const MEMBER_NUMBER_DIGITS = 6;
/** FR-ID-05: IDs issued before SRD 5.1 still sign in. USH-YYYY-NNNN. */
export const TRAINEE_ID_PATTERN = /^USH-\d{4}-\d{4}$/;
/** Legacy intern series, USH-INT-YYYY-NNNN (revised A1 design). */
export const INTERN_ID_PATTERN = /^USH-INT-\d{4}-\d{4}$/;

/** FR-ID-06: a program code is 2–4 capital letters, e.g. FD, API, ICT. */
export const PROGRAM_CODE_PATTERN = /^[A-Z]{2,4}$/;
export const programCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(PROGRAM_CODE_PATTERN, 'Use 2 to 4 letters, e.g. FD.');

/** The TYPE part of an ID: TRA for training (languages included), INT for internships. */
export const MEMBER_ID_TYPE = { TRAINEE: 'TRA', INTERN: 'INT' } as const;

/** Who a trainee account belongs to: a course trainee or an intern. */
export const MemberKind = {
  TRAINEE: 'TRAINEE',
  INTERN: 'INTERN',
} as const;
export type MemberKind = (typeof MemberKind)[keyof typeof MemberKind];

/** FR-AUTH-05: an employer registers as a company (or NGO) or as an individual. */
export const EmployerType = {
  COMPANY: 'COMPANY',
  INDIVIDUAL: 'INDIVIDUAL',
} as const;
export type EmployerType = (typeof EmployerType)[keyof typeof EmployerType];

/** FR-AUTH-07: failed attempts allowed before the lock, and the lock length. */
export const LOGIN_MAX_ATTEMPTS = 5;
export const LOGIN_LOCK_MINUTES = 15;
/** FR-AUTH-06: password reset links expire after 60 minutes. */
export const PASSWORD_RESET_MINUTES = 60;
/** FR-AUTH-09: the emailed admin sign-in code is valid for 10 minutes. */
export const ADMIN_CODE_MINUTES = 10;
export const ADMIN_CODE_LENGTH = 6;

/** Trims and upper-cases a typed ID, so "ush-2026-tra-fd-0001 " is accepted. */
export const memberIdSchema = z
  .string()
  .trim()
  .toUpperCase()
  .refine(
    (value) =>
      MEMBER_ID_PATTERN.test(value) ||
      TRAINEE_ID_PATTERN.test(value) ||
      INTERN_ID_PATTERN.test(value),
    'Enter your ID as it appears in your email, e.g. USH-2026-TRA-FD-000500.',
  );

export function memberKindOf(memberId: string): MemberKind {
  const match = MEMBER_ID_PATTERN.exec(memberId);
  if (match) return match[1] === MEMBER_ID_TYPE.INTERN ? MemberKind.INTERN : MemberKind.TRAINEE;
  return INTERN_ID_PATTERN.test(memberId) ? MemberKind.INTERN : MemberKind.TRAINEE;
}

/** The start of an ID made in `year`, e.g. "USH-2026-TRA-FD-". */
export function memberIdPrefix(kind: MemberKind, code: string, year: number): string {
  return `USH-${year}-${MEMBER_ID_TYPE[kind]}-${code}-`;
}

/** The number at the end of a new-format ID, or null for anything else. */
export function memberIdNumber(memberId: string): number | null {
  return MEMBER_ID_PATTERN.test(memberId)
    ? Number(memberId.slice(memberId.lastIndexOf('-') + 1))
    : null;
}

/**
 * The next ID, given the highest number used so far by any ID (null: none
 * yet). Never below FIRST_MEMBER_NUMBER.
 */
export function nextMemberIdAfter(
  kind: MemberKind,
  code: string,
  year: number,
  lastNumber: number | null,
): string {
  const next = Math.max((lastNumber ?? 0) + 1, FIRST_MEMBER_NUMBER);
  return `${memberIdPrefix(kind, code, year)}${String(next).padStart(MEMBER_NUMBER_DIGITS, '0')}`;
}

/** A trimmed, lower-case email address, as accounts store it. */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter a valid email address.'));

/**
 * FR-AUTH-03: at least 8 characters with a letter and a number. The checklist
 * under password fields is built from the same rules.
 */
export const PASSWORD_RULES = [
  { key: 'length', test: (value: string) => value.length >= 8 },
  { key: 'letter', test: (value: string) => /\p{L}/u.test(value) },
  { key: 'number', test: (value: string) => /\d/.test(value) },
] as const;
export type PasswordRuleKey = (typeof PASSWORD_RULES)[number]['key'];

/** 0–4 strength score for the bar under a new password (rules met, plus a bonus for 12+ mixed characters). */
export function passwordStrength(value: string): number {
  if (!value) return 0;
  const met = PASSWORD_RULES.filter((rule) => rule.test(value)).length;
  const strongExtra = value.length >= 12 && /[^\p{L}\d]|\p{Lu}/u.test(value) ? 1 : 0;
  return Math.min(4, met + strongExtra);
}

export const newPasswordSchema = z
  .string()
  .max(128, 'Use at most 128 characters.')
  .refine((value) => PASSWORD_RULES.every((rule) => rule.test(value)), {
    message: 'Use at least 8 characters with a letter and a number.',
  });

const passwordInput = z.string().min(1, 'Enter your password.').max(128);

// ---------------------------------------------------------------- Requests

/** FR-AUTH-01: trainee and intern login. */
export const traineeLoginSchema = z.object({
  memberId: memberIdSchema,
  password: passwordInput,
  remember: z.boolean().default(false),
});
export type TraineeLoginInput = z.infer<typeof traineeLoginSchema>;

/** FR-AUTH-04: employer login. */
export const employerLoginSchema = z.object({
  email: emailSchema,
  password: passwordInput,
  remember: z.boolean().default(false),
});
export type EmployerLoginInput = z.infer<typeof employerLoginSchema>;

/** FR-AUTH-09, step 1: staff email and password; the API emails a code. */
export const adminLoginSchema = z.object({
  email: emailSchema,
  password: passwordInput,
});
export type AdminLoginInput = z.infer<typeof adminLoginSchema>;

/** FR-AUTH-09, step 2: the emailed 6-digit code. */
export const adminVerifySchema = z.object({
  challengeId: z.uuid(),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit code from your email.'),
});
export type AdminVerifyInput = z.infer<typeof adminVerifySchema>;

/** FR-AUTH-03: the API only needs the new password; the form also asks to confirm it. */
export const setPasswordSchema = z.object({ newPassword: newPasswordSchema });
export type SetPasswordInput = z.infer<typeof setPasswordSchema>;

/** The new-password form (first login and reset): both fields must match. */
export const newPasswordFormSchema = z
  .object({
    newPassword: newPasswordSchema,
    confirmPassword: z.string().min(1, 'Re-enter your new password.'),
  })
  .refine((value) => value.newPassword === value.confirmPassword, {
    path: ['confirmPassword'],
    message: 'The passwords do not match.',
  });
export type NewPasswordFormInput = z.infer<typeof newPasswordFormSchema>;

/**
 * Changing your password while signed in: the current password proves it is
 * you, not someone at an unattended computer. The form also confirms it.
 */
export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.').max(128),
    newPassword: newPasswordSchema,
  })
  .refine((value) => value.newPassword !== value.currentPassword, {
    path: ['newPassword'],
    message: 'Choose a password different from your current one.',
  });
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const changePasswordFormSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.').max(128),
    newPassword: newPasswordSchema,
    confirmPassword: z.string().min(1, 'Re-enter your new password.'),
  })
  .refine((value) => value.newPassword === value.confirmPassword, {
    path: ['confirmPassword'],
    message: 'The passwords do not match.',
  })
  .refine((value) => value.newPassword !== value.currentPassword, {
    path: ['newPassword'],
    message: 'Choose a password different from your current one.',
  });
export type ChangePasswordFormInput = z.infer<typeof changePasswordFormSchema>;

/**
 * FR-AUTH-06: trainees and interns give their ID, employers and staff their
 * email, in the same `identifier` field. The output is normalised (upper-case
 * ID, lower-case email).
 */
export const forgotPasswordSchema = z
  .object({
    as: z.enum([Role.TRAINEE, Role.EMPLOYER, Role.ADMIN]),
    identifier: z.string().trim().min(1, 'Enter your ID or email.').max(254),
  })
  .transform((value, ctx) => {
    const result =
      value.as === Role.TRAINEE
        ? memberIdSchema.safeParse(value.identifier)
        : emailSchema.safeParse(value.identifier);
    if (!result.success) {
      ctx.addIssue({
        code: 'custom',
        path: ['identifier'],
        message: result.error.issues[0]?.message ?? 'Check this field.',
      });
      return z.NEVER;
    }
    return { as: value.as, identifier: result.data };
  });
export type ForgotPasswordInput = z.output<typeof forgotPasswordSchema>;

/** Reset tokens are 32 random bytes, base64url-encoded (43 characters). */
export const resetTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/, 'This link is invalid.');

export const resetPasswordSchema = z.object({
  token: resetTokenSchema,
  newPassword: newPasswordSchema,
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const checkResetTokenSchema = z.object({ token: resetTokenSchema });

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value ? value : undefined));

/** FR-AUTH-05: the public "Register as an Employer" form. */
export const employerRegistrationSchema = z.object({
  accountType: z.enum([EmployerType.COMPANY, EmployerType.INDIVIDUAL], {
    error: 'Choose an account type.',
  }),
  name: z.string().trim().min(2, 'Enter the company or your full name.').max(160),
  contactPerson: z.string().trim().min(2, 'Enter the contact person.').max(120),
  email: emailSchema,
  phone: rwandaPhoneSchema,
  tin: optionalText(9).pipe(
    z
      .string()
      .regex(/^\d{9}$/, 'A TIN has 9 digits.')
      .optional(),
  ),
  companyWebsite: optionalText(200).pipe(
    z
      .url({ protocol: /^https?$/, error: 'Enter a full address, e.g. https://imena.rw' })
      .optional(),
  ),
  description: z
    .string()
    .trim()
    .min(20, 'Tell us a little more (at least 20 characters).')
    .max(1000, 'Use at most 1,000 characters.'),
  consent: consentSchema,
});
export type EmployerRegistrationInput = z.input<typeof employerRegistrationSchema>;
export type EmployerRegistration = z.output<typeof employerRegistrationSchema>;

// --------------------------------------------------------------- Responses

/** The signed-in user, as returned by GET /api/auth/me and every login. */
export const sessionUserSchema = z.object({
  id: z.uuid(),
  role: z.enum([Role.TRAINEE, Role.EMPLOYER, Role.ADMIN, Role.TRAINER]),
  displayName: z.string(),
  email: z.string().nullable(),
  mustChangePassword: z.boolean(),
  /** Trainees and interns only. */
  memberId: z.string().nullable(),
  memberKind: z.enum([MemberKind.TRAINEE, MemberKind.INTERN]).nullable(),
  program: z.string().nullable(),
});
export type SessionUser = z.infer<typeof sessionUserSchema>;

export const sessionResponseSchema = z.object({ user: sessionUserSchema });
export type SessionResponse = z.infer<typeof sessionResponseSchema>;

/** Step 1 of the admin login: the code was emailed to this (masked) address. */
export const adminChallengeResponseSchema = z.object({
  challengeId: z.uuid(),
  maskedEmail: z.string(),
  expiresInMinutes: z.number().int(),
});
export type AdminChallengeResponse = z.infer<typeof adminChallengeResponseSchema>;

/**
 * What the staff password step did: emailed a code (the normal case), or
 * signed the admin in directly because the API runs with ADMIN_LOGIN_CODE=OFF
 * (only while email cannot be delivered).
 */
export const AdminLoginStep = { CODE_SENT: 'CODE_SENT', SIGNED_IN: 'SIGNED_IN' } as const;
export type AdminLoginStep = (typeof AdminLoginStep)[keyof typeof AdminLoginStep];

/** CODE_SENT carries the challenge and no user; SIGNED_IN the user and no challenge. */
export const adminLoginResponseSchema = z.object({
  step: z.enum([AdminLoginStep.CODE_SENT, AdminLoginStep.SIGNED_IN]),
  challenge: adminChallengeResponseSchema.nullable(),
  user: sessionUserSchema.nullable(),
});
export type AdminLoginResponse = z.infer<typeof adminLoginResponseSchema>;

export const resetTokenStatusSchema = z.object({
  status: z.enum(['VALID', 'EXPIRED', 'INVALID']),
});
export type ResetTokenStatus = z.infer<typeof resetTokenStatusSchema>;

export const okResponseSchema = z.object({ ok: z.literal(true) });

/** `details` of an INVALID_CREDENTIALS error, so the form can say how many tries remain. */
export const invalidCredentialsDetailsSchema = z.object({ attemptsLeft: z.number().int() });
/** `details` of an ACCOUNT_LOCKED error. */
export const accountLockedDetailsSchema = z.object({ retryAfterMinutes: z.number().int() });

/** Where each role lands after login (FR-AUTH-08). */
export const DASHBOARD_PATHS = {
  TRAINEE: '/trainee',
  EMPLOYER: '/employer',
  ADMIN: '/admin',
  TRAINER: '/trainer',
} as const satisfies Record<SessionUser['role'], string>;

/** Masks an email for display: "info@imena.rw" → "i***@imena.rw". */
export function maskEmail(email: string): string {
  const [local = '', domain = ''] = email.split('@');
  return `${local.slice(0, 1)}***@${domain}`;
}
