import { z } from 'zod';
import { EmployerType } from '../auth/index.js';
import { UserStatus } from '../enums/index.js';
import { traineeActivitySchema } from '../trainees/index.js';

/**
 * AD3 Employer approvals (FR-ADM-02). An employer's place in the review, read
 * from the account's status: a request is PENDING until an Admin approves it
 * (the account becomes ACTIVE and a password is emailed) or rejects it.
 */
export const EmployerAccountStatus = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  DEACTIVATED: 'DEACTIVATED',
} as const;
export type EmployerAccountStatus =
  (typeof EmployerAccountStatus)[keyof typeof EmployerAccountStatus];

export const employerAccountStatusSchema = z.enum([
  EmployerAccountStatus.PENDING,
  EmployerAccountStatus.APPROVED,
  EmployerAccountStatus.REJECTED,
  EmployerAccountStatus.DEACTIVATED,
]);

/** The review status shown for an account status. */
export function employerAccountStatus(status: UserStatus): EmployerAccountStatus {
  switch (status) {
    case UserStatus.ACTIVE:
      return EmployerAccountStatus.APPROVED;
    case UserStatus.REJECTED:
      return EmployerAccountStatus.REJECTED;
    case UserStatus.DEACTIVATED:
      return EmployerAccountStatus.DEACTIVATED;
    default:
      return EmployerAccountStatus.PENDING;
  }
}

export const EMPLOYERS_PAGE_SIZE = 25;

export const employerListQuerySchema = z.object({
  status: employerAccountStatusSchema.default(EmployerAccountStatus.PENDING),
  /** Company or person name, contact person or email. */
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
export type EmployerListQuery = {
  status?: EmployerAccountStatus;
  q?: string;
  page?: number;
};

export const employerSummarySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  type: z.enum([EmployerType.COMPANY, EmployerType.INDIVIDUAL]),
  contactPerson: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  tin: z.string().nullable(),
  website: z.string().nullable(),
  description: z.string(),
  status: employerAccountStatusSchema,
  requestedAt: z.iso.datetime(),
  approvedAt: z.iso.datetime().nullable(),
  /** The admin who approved the request. */
  approvedBy: z.string().nullable(),
  rejectedAt: z.iso.datetime().nullable(),
  rejectionReason: z.string().nullable(),
  lastLoginAt: z.iso.datetime().nullable(),
});
export type EmployerSummary = z.infer<typeof employerSummarySchema>;

export const employerListResponseSchema = z.object({
  employers: z.array(employerSummarySchema),
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
  /** How many employers have each status, for the tab counts. */
  counts: z.object({
    PENDING: z.number().int(),
    APPROVED: z.number().int(),
    REJECTED: z.number().int(),
    DEACTIVATED: z.number().int(),
  }),
});
export type EmployerListResponse = z.infer<typeof employerListResponseSchema>;

export const employerDetailSchema = employerSummarySchema.extend({
  activity: z.array(traineeActivitySchema),
});
export type EmployerDetail = z.infer<typeof employerDetailSchema>;

export const EMPLOYER_REJECTION_MAX = 500;

/** FR-ADM-02: rejecting a request needs a reason, which is emailed to the applicant. */
export const rejectEmployerSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(10, 'Give a reason of at least 10 characters; it is emailed to the applicant.')
    .max(EMPLOYER_REJECTION_MAX, `Keep the reason under ${EMPLOYER_REJECTION_MAX} characters.`),
});
export type RejectEmployerInput = z.infer<typeof rejectEmployerSchema>;

export const employerDetailResponseSchema = z.object({ employer: employerDetailSchema });
export type EmployerDetailResponse = z.infer<typeof employerDetailResponseSchema>;
