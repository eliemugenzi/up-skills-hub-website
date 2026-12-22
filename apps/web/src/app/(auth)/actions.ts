'use server';

import {
  adminLoginSchema,
  AdminLoginStep,
  adminVerifySchema,
  AUTH_COOKIES,
  employerLoginSchema,
  employerRegistrationSchema,
  ErrorCode,
  forgotPasswordSchema,
  HONEYPOT_FIELD,
  resetPasswordSchema,
  type SessionUser,
  setPasswordSchema,
  traineeLoginSchema,
} from '@up-skills-hub/shared';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { serverApi } from '@/lib/api/server';
import { detailNumber, readApiError } from '@/lib/auth/api-error';
import { safeNext } from '@/lib/auth/session';
import { parseSetCookies } from '@/lib/auth/set-cookie';

/**
 * Auth server actions (SRD §5). Each re-validates its input with the shared
 * schema, calls the API, and copies the API's session cookies onto the web
 * origin. Results carry a user-facing message; tokens never reach the browser
 * outside httpOnly cookies.
 */

export type AuthFailure = {
  ok: false;
  code: string;
  message: string;
  /** Field to attach the message to, when it belongs to one. */
  field?: string;
};
export type AuthResult<T = object> = ({ ok: true } & T) | AuthFailure;

async function copyCookies(response: Response): Promise<void> {
  const jar = await cookies();
  for (const cookie of parseSetCookies(response)) {
    if (cookie.value) jar.set(cookie.name, cookie.value, cookie.options);
    else jar.delete(cookie.name);
  }
}

/** Turns an API or network error into a message from Auth.errors. */
async function failure(
  error: unknown,
  context: 'memberId' | 'email' | 'code' | 'link' | 'form' = 'form',
): Promise<AuthFailure> {
  const t = await getTranslations('Auth.errors');
  const apiError = readApiError(error);
  const code = apiError?.code ?? ErrorCode.INTERNAL_ERROR;
  switch (code) {
    case ErrorCode.INVALID_CREDENTIALS: {
      const attemptsLeft = detailNumber(apiError, 'attemptsLeft');
      const base = t(context === 'memberId' ? 'invalidMemberId' : 'invalidEmail');
      return {
        ok: false,
        code,
        message:
          attemptsLeft === undefined
            ? base
            : `${base} ${t('attemptsLeft', { count: attemptsLeft })}`,
      };
    }
    case ErrorCode.ACCOUNT_LOCKED:
      return {
        ok: false,
        code,
        message: t('locked', { minutes: detailNumber(apiError, 'retryAfterMinutes') ?? 15 }),
      };
    case ErrorCode.ACCOUNT_PENDING:
      return { ok: false, code, message: t('pending') };
    case ErrorCode.ACCOUNT_DEACTIVATED:
      return { ok: false, code, message: t('deactivated') };
    case ErrorCode.INVALID_CODE:
      return { ok: false, code, message: t('invalidCode'), field: 'code' };
    case ErrorCode.TOKEN_EXPIRED:
      return {
        ok: false,
        code,
        message: t(context === 'code' ? 'codeExpired' : 'linkExpired'),
      };
    case ErrorCode.TOKEN_INVALID:
      return { ok: false, code, message: t('linkInvalid') };
    case ErrorCode.EMAIL_TAKEN:
      return { ok: false, code, message: t('emailTaken'), field: 'email' };
    case ErrorCode.TOO_MANY_REQUESTS:
      return { ok: false, code, message: t('tooManyRequests') };
    case ErrorCode.VALIDATION_FAILED:
      return { ok: false, code, message: t('invalid') };
    default:
      return { ok: false, code, message: t('generic') };
  }
}

async function invalid(): Promise<AuthFailure> {
  const t = await getTranslations('Auth.errors');
  return { ok: false, code: ErrorCode.VALIDATION_FAILED, message: t('invalid') };
}

async function signedIn(user: SessionUser, response: Response, next: unknown): Promise<never> {
  await copyCookies(response);
  redirect(safeNext(next, user));
}

// ------------------------------------------------------------------ Login

/** FR-AUTH-01: trainee or intern login. Redirects to the dashboard (or /first-login). */
export async function loginTrainee(input: unknown, next?: string): Promise<AuthFailure> {
  const parsed = traineeLoginSchema.safeParse(input);
  if (!parsed.success) return invalid();
  const api = await serverApi();
  const { data, error, response } = await api
    .POST('/api/auth/login/trainee', { body: parsed.data })
    .catch((cause: unknown) => ({ data: undefined, error: cause, response: undefined }));
  if (!data || !response) return failure(error, 'memberId');
  return signedIn(data.user, response, next);
}

/** FR-AUTH-04: employer login. */
export async function loginEmployer(input: unknown, next?: string): Promise<AuthFailure> {
  const parsed = employerLoginSchema.safeParse(input);
  if (!parsed.success) return invalid();
  const api = await serverApi();
  const { data, error, response } = await api
    .POST('/api/auth/login/employer', { body: parsed.data })
    .catch((cause: unknown) => ({ data: undefined, error: cause, response: undefined }));
  if (!data || !response) return failure(error, 'email');
  return signedIn(data.user, response, next);
}

/**
 * FR-AUTH-09 step 1: password check; the API emails a 6-digit code. While the
 * API runs with ADMIN_LOGIN_CODE=OFF it signs in at once, and this redirects.
 */
export async function startStaffLogin(
  input: unknown,
  next?: string,
): Promise<AuthResult<{ challengeId: string; maskedEmail: string; expiresInMinutes: number }>> {
  const parsed = adminLoginSchema.safeParse(input);
  if (!parsed.success) return invalid();
  const api = await serverApi();
  const { data, error, response } = await api
    .POST('/api/auth/login/admin', { body: parsed.data })
    .catch((cause: unknown) => ({ data: undefined, error: cause, response: undefined }));
  if (!data || !response) return failure(error, 'email');
  if (data.step === AdminLoginStep.SIGNED_IN && data.user) {
    return signedIn(data.user, response, next);
  }
  if (!data.challenge) return failure(error, 'email');
  return { ok: true, ...data.challenge };
}

/** FR-AUTH-09 step 2: the emailed code. */
export async function verifyStaffLogin(input: unknown, next?: string): Promise<AuthFailure> {
  const parsed = adminVerifySchema.safeParse(input);
  if (!parsed.success) return invalid();
  const api = await serverApi();
  const { data, error, response } = await api
    .POST('/api/auth/login/admin/verify', { body: parsed.data })
    .catch((cause: unknown) => ({ data: undefined, error: cause, response: undefined }));
  if (!data || !response) return failure(error, 'code');
  return signedIn(data.user, response, next);
}

/** Ends the session on the API and in this browser. */
export async function logout(): Promise<never> {
  const api = await serverApi();
  const result = await api.POST('/api/auth/logout').catch(() => null);
  if (result?.response) await copyCookies(result.response);
  const jar = await cookies();
  jar.delete(AUTH_COOKIES.ACCESS_TOKEN);
  jar.delete(AUTH_COOKIES.REFRESH_TOKEN);
  redirect('/login');
}

// --------------------------------------------------------------- Passwords

/** FR-AUTH-03: first-login password change, then on to the dashboard. */
export async function setFirstPassword(input: unknown): Promise<AuthFailure> {
  const parsed = setPasswordSchema.safeParse(input);
  if (!parsed.success) return invalid();
  const api = await serverApi();
  const { data, error, response } = await api
    .POST('/api/auth/password', { body: parsed.data })
    .catch((cause: unknown) => ({ data: undefined, error: cause, response: undefined }));
  if (!data || !response) {
    if (readApiError(error)?.code === ErrorCode.UNAUTHORIZED) redirect('/login');
    return failure(error);
  }
  return signedIn(data.user, response, undefined);
}

/** FR-AUTH-06: always reports success when the request was well-formed. */
export async function requestPasswordReset(input: unknown): Promise<AuthResult> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) return invalid();
  const api = await serverApi();
  const { error } = await api
    .POST('/api/auth/forgot-password', { body: parsed.data })
    .catch((cause: unknown) => ({ error: cause }));
  return error ? failure(error) : { ok: true };
}

/** FR-AUTH-06: sets the new password from an emailed link. */
export async function resetPassword(input: unknown): Promise<AuthResult> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) return invalid();
  const api = await serverApi();
  const { error } = await api
    .POST('/api/auth/reset-password', { body: parsed.data })
    .catch((cause: unknown) => ({ error: cause }));
  return error ? failure(error, 'link') : { ok: true };
}

// ---------------------------------------------------------- Employer sign-up

/** FR-AUTH-05. Bots that fill the honeypot get a silent success. */
export async function registerEmployer(input: unknown): Promise<AuthResult> {
  const honeypot =
    typeof input === 'object' && input !== null
      ? (input as Record<string, unknown>)[HONEYPOT_FIELD]
      : undefined;
  if (typeof honeypot === 'string' && honeypot.trim() !== '') return { ok: true };

  const parsed = employerRegistrationSchema.safeParse(input);
  if (!parsed.success) return invalid();
  const api = await serverApi();
  const { error } = await api
    .POST('/api/employers/register', { body: { ...parsed.data, consent: true } })
    .catch((cause: unknown) => ({ error: cause }));
  return error ? failure(error) : { ok: true };
}
