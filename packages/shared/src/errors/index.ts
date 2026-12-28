import { z } from 'zod';

/** Machine-readable error codes returned in `ApiError.code`. */
export const ErrorCode = {
  BAD_REQUEST: 'BAD_REQUEST',
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  TOO_MANY_REQUESTS: 'TOO_MANY_REQUESTS',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  /** S5: the site is in maintenance mode; only admins get through. */
  MAINTENANCE: 'MAINTENANCE',
  // Authentication (SRD §5). The web app picks its message from the code.
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  ACCOUNT_LOCKED: 'ACCOUNT_LOCKED',
  ACCOUNT_PENDING: 'ACCOUNT_PENDING',
  ACCOUNT_DEACTIVATED: 'ACCOUNT_DEACTIVATED',
  PASSWORD_CHANGE_REQUIRED: 'PASSWORD_CHANGE_REQUIRED',
  INVALID_CODE: 'INVALID_CODE',
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  TOKEN_INVALID: 'TOKEN_INVALID',
  EMAIL_TAKEN: 'EMAIL_TAKEN',
  /** SRD 5.1: a program has no code, so no ID can be built for it. */
  PROGRAM_CODE_MISSING: 'PROGRAM_CODE_MISSING',
  /** FR-ID-06: another program or language level already uses the code. */
  PROGRAM_CODE_TAKEN: 'PROGRAM_CODE_TAKEN',
  // Registrations and enrolments (FR-ADM-01, FR-ADM-07).
  ALREADY_ENROLLED: 'ALREADY_ENROLLED',
  /** NFR-CRT-04: the certificate PDF could not be created; the admin can retry. */
  PDF_FAILED: 'PDF_FAILED',
  /** The action does not fit the registration's status (e.g. confirming before payment). */
  INVALID_STATUS: 'INVALID_STATUS',
  /** An email carrying a password could not be sent, so the change was not saved. */
  EMAIL_NOT_SENT: 'EMAIL_NOT_SENT',
} as const;
export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

/** Body of every non-2xx API response, produced by the API's global exception filter. */
export const apiErrorSchema = z.object({
  statusCode: z.number().int(),
  code: z.string(),
  message: z.string(),
  details: z.unknown().optional(),
});
export type ApiError = z.infer<typeof apiErrorSchema>;
