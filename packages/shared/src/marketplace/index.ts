import { z } from 'zod';
import { EmployerType } from '../auth/index.js';
import { PaymentStatus, TaskStatus } from '../enums/index.js';
import { rwandaPhoneSchema } from '../leads/index.js';
import { districtSchema, skillSchema, webLinkSchema } from '../talent/index.js';

/*
 * Phase 3 posting and paying (SRD §5.4, FR-PST-01–05, FR-EMP-04, FR-EMP-07,
 * FR-ADM-04, FR-ADM-05). Payments are simulated everywhere (PR 3 decision):
 * no money moves, and every payment screen says so.
 */

// ── Marketplace fee settings (AD11 Fees, FR-ADM-05) ──────────────────────

export const marketplaceFeesSchema = z.object({
  /** Percentage of the budget, to one decimal place (e.g. 1 or 1.5). */
  feePercent: z.coerce
    .number({ error: 'Enter a percentage.' })
    .min(0, 'The fee cannot be negative.')
    .max(20, 'Use at most 20%.')
    .refine(
      (value) => Math.abs(value * 10 - Math.round(value * 10)) < 1e-9,
      'Use at most one decimal place.',
    ),
  minimumFeeRwf: z.coerce
    .number({ error: 'Enter an amount in RWF.' })
    .int('Use whole francs.')
    .min(0, 'The amount cannot be negative.')
    .max(1_000_000, 'Use at most 1,000,000 RWF.'),
  minimumBudgetRwf: z.coerce
    .number({ error: 'Enter an amount in RWF.' })
    .int('Use whole francs.')
    .min(1_000, 'Use at least 1,000 RWF.')
    .max(100_000_000, 'Use at most 100,000,000 RWF.'),
  /** T7: monthly training fees are due by this day of each month (FR-TRN-01). */
  trainingFeeDueDay: z.coerce
    .number({ error: 'Enter a day of the month.' })
    .int('Use a whole day.')
    .min(1, 'Use a day from 1 to 28.')
    .max(28, 'Use a day from 1 to 28.'),
});
export type MarketplaceFees = z.infer<typeof marketplaceFeesSchema>;

export const MarketplaceFeeField = {
  FEE_PERCENT: 'FEE_PERCENT',
  MINIMUM_FEE: 'MINIMUM_FEE',
  MINIMUM_BUDGET: 'MINIMUM_BUDGET',
  TRAINING_FEE_DUE_DAY: 'TRAINING_FEE_DUE_DAY',
} as const;
export type MarketplaceFeeField = (typeof MarketplaceFeeField)[keyof typeof MarketplaceFeeField];

export const feeChangeSchema = z.object({
  at: z.iso.datetime(),
  admin: z.string().nullable(),
  field: z.enum(MarketplaceFeeField),
  from: z.number(),
  to: z.number(),
});
export type FeeChange = z.infer<typeof feeChangeSchema>;

export const marketplaceFeesResponseSchema = z.object({
  fees: marketplaceFeesSchema,
  /** The latest changes, newest first. */
  history: z.array(feeChangeSchema),
});
export type MarketplaceFeesResponse = z.infer<typeof marketplaceFeesResponseSchema>;

// ── Company profile (E7, FR-EMP-07) ───────────────────────────────────────

export const INDUSTRIES = [
  'INFORMATION_TECHNOLOGY',
  'FINANCIAL_SERVICES',
  'RETAIL_ECOMMERCE',
  'HOSPITALITY_TOURISM',
  'AGRICULTURE',
  'EDUCATION',
  'CREATIVE_MEDIA',
  'LOGISTICS',
  'HEALTHCARE',
  'NGO_PUBLIC',
  'OTHER',
] as const;
export const industrySchema = z.enum(INDUSTRIES);
export type Industry = z.infer<typeof industrySchema>;

export const COMPANY_DESCRIPTION_MAX = 1000;
export const COMPANY_LOGO_UPLOAD = { maxBytes: 2 * 1024 * 1024 } as const;

export const companyProfileSchema = z.object({
  type: z.enum([EmployerType.COMPANY, EmployerType.INDIVIDUAL]),
  name: z.string(),
  logoUrl: z.string().nullable(),
  industry: industrySchema.nullable(),
  district: districtSchema.nullable(),
  description: z.string(),
  website: z.string().nullable(),
  tin: z.string().nullable(),
  /** Never shown publicly. */
  contactPerson: z.string(),
  phone: z.string().nullable(),
  email: z.string(),
});
export type CompanyProfile = z.infer<typeof companyProfileSchema>;
export const companyProfileResponseSchema = z.object({ profile: companyProfileSchema });

const blankToNull = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? null : value;

export const updateCompanyProfileSchema = z.object({
  name: z.string().trim().min(2, 'Enter the company or your full name.').max(160),
  industry: z.preprocess(blankToNull, industrySchema.nullable()),
  district: z.preprocess(blankToNull, districtSchema.nullable()),
  description: z
    .string()
    .trim()
    .min(20, 'Tell trainees a little more (at least 20 characters).')
    .max(
      COMPANY_DESCRIPTION_MAX,
      `Use at most ${COMPANY_DESCRIPTION_MAX.toLocaleString('en')} characters.`,
    ),
  website: z.preprocess(blankToNull, webLinkSchema.nullable()),
  tin: z.preprocess(
    blankToNull,
    z
      .string()
      .trim()
      .regex(/^\d{9}$/, 'A TIN has 9 digits.')
      .nullable(),
  ),
  contactPerson: z.string().trim().min(2, 'Enter the contact person.').max(120),
  phone: rwandaPhoneSchema,
});
export type UpdateCompanyProfileInput = z.input<typeof updateCompanyProfileSchema>;

// ── Tasks (M5, FR-PST-01) ─────────────────────────────────────────────────

export const TASK_TITLE_MAX = 100;
export const TASK_DESCRIPTION_MAX = 5000;
export const TASK_SKILLS_MAX = 5;
export const TASK_DEADLINE_DAYS_MAX = 365;
export const TASK_ATTACHMENTS = {
  maxCount: 3,
  maxBytes: 10 * 1024 * 1024,
  mimeTypes: [
    'application/pdf',
    'image/png',
    'image/jpeg',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ],
} as const;
export type TaskAttachmentType = (typeof TASK_ATTACHMENTS.mimeTypes)[number];

/**
 * The real type of a task attachment from its bytes: PDF, PNG, JPG or DOCX
 * (a ZIP holding word/document.xml), else null.
 */
export function detectAttachmentType(bytes: Uint8Array): TaskAttachmentType | null {
  const starts = (sig: number[]) => sig.every((byte, index) => bytes[index] === byte);
  if (starts([0x25, 0x50, 0x44, 0x46, 0x2d])) return 'application/pdf';
  if (starts([0x89, 0x50, 0x4e, 0x47])) return 'image/png';
  if (starts([0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (starts([0x50, 0x4b, 0x03, 0x04])) {
    // Word documents keep their body in word/document.xml; the name appears
    // in the ZIP's local headers near the start.
    const needle = [0x77, 0x6f, 0x72, 0x64, 0x2f]; // "word/"
    const end = Math.min(bytes.length, 64 * 1024) - needle.length;
    let found = false;
    for (let i = 0; i <= end && !found; i += 1) {
      found = needle.every((byte, offset) => bytes[i + offset] === byte);
    }
    if (found) {
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    }
  }
  return null;
}

export const TaskDeadlineKind = { DAYS: 'DAYS', DATE: 'DATE' } as const;
export type TaskDeadlineKind = (typeof TaskDeadlineKind)[keyof typeof TaskDeadlineKind];

/** Today in Kigali (UTC+2) as YYYY-MM-DD. */
export function kigaliToday(now = new Date()): string {
  return new Date(now.getTime() + 2 * 3_600_000).toISOString().slice(0, 10);
}

/**
 * M5's form, sent as JSON in the `data` field beside the files. The minimum
 * budget is an admin setting, so the API checks it against the database.
 */
export const taskFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(5, 'Add a title (at least 5 characters).')
      .max(TASK_TITLE_MAX, `Use at most ${TASK_TITLE_MAX} characters.`),
    description: z
      .string()
      .trim()
      .min(30, 'Describe the task in a little more detail (at least 30 characters).')
      .max(
        TASK_DESCRIPTION_MAX,
        `Use at most ${TASK_DESCRIPTION_MAX.toLocaleString('en')} characters.`,
      ),
    skillIds: z
      .array(z.uuid())
      .min(1, 'Choose at least one skill.')
      .max(TASK_SKILLS_MAX, `Choose at most ${TASK_SKILLS_MAX} skills.`)
      .refine((ids) => new Set(ids).size === ids.length, 'Each skill can be chosen once.'),
    budgetRwf: z.coerce
      .number({ error: 'Enter the budget in RWF.' })
      .int('Use whole francs.')
      .min(1, 'Enter the budget in RWF.')
      .max(100_000_000, 'Use at most 100,000,000 RWF.'),
    deadlineKind: z.enum(TaskDeadlineKind),
    /** With DAYS: days after the task goes live. */
    deadlineDays: z.coerce.number().int().min(1).max(TASK_DEADLINE_DAYS_MAX).nullable().optional(),
    /** With DATE: the last day, in Kigali. */
    deadlineDate: z.iso.date().nullable().optional(),
    /** Addresses of attachments already on the task that stay. */
    keepAttachments: z.array(z.string().max(200)).max(TASK_ATTACHMENTS.maxCount).default([]),
  })
  .superRefine((value, ctx) => {
    if (value.deadlineKind === TaskDeadlineKind.DAYS && !value.deadlineDays) {
      ctx.addIssue({
        code: 'custom',
        path: ['deadlineDays'],
        message: `Enter a number of days from 1 to ${TASK_DEADLINE_DAYS_MAX}.`,
      });
    }
    if (value.deadlineKind === TaskDeadlineKind.DATE) {
      const today = kigaliToday();
      const latest = new Date(`${today}T12:00:00Z`);
      latest.setUTCDate(latest.getUTCDate() + TASK_DEADLINE_DAYS_MAX);
      if (!value.deadlineDate || value.deadlineDate <= today) {
        ctx.addIssue({
          code: 'custom',
          path: ['deadlineDate'],
          message: 'Choose a date after today.',
        });
      } else if (value.deadlineDate > latest.toISOString().slice(0, 10)) {
        ctx.addIssue({
          code: 'custom',
          path: ['deadlineDate'],
          message: 'Choose a date within a year.',
        });
      }
    }
  });
export type TaskFormInput = z.input<typeof taskFormSchema>;
export type TaskForm = z.output<typeof taskFormSchema>;

export const FeePaymentMethod = {
  MTN_MOMO: 'MTN_MOMO',
  AIRTEL_MONEY: 'AIRTEL_MONEY',
  CARD: 'CARD',
} as const;
export type FeePaymentMethod = (typeof FeePaymentMethod)[keyof typeof FeePaymentMethod];
export const FEE_PAYMENT_METHODS = Object.values(FeePaymentMethod);

/** Why a payment failed. */
export const PaymentFailure = {
  DECLINED: 'DECLINED',
  TIMED_OUT: 'TIMED_OUT',
  CANCELLED: 'CANCELLED',
} as const;
export type PaymentFailure = (typeof PaymentFailure)[keyof typeof PaymentFailure];

export const RefundReason = {
  TASK_REJECTED: 'TASK_REJECTED',
  DUPLICATE: 'DUPLICATE',
  OTHER: 'OTHER',
} as const;
export type RefundReason = (typeof RefundReason)[keyof typeof RefundReason];

/** How long a phone prompt waits for approval (M6 "2:00 remaining"). */
export const PAYMENT_PROMPT_SECONDS = 120;

export const paymentSchema = z.object({
  id: z.uuid(),
  reference: z.string(),
  amountRwf: z.number().int(),
  method: z.enum(FeePaymentMethod),
  /** The mobile money number, masked except its last digits. */
  phone: z.string().nullable(),
  status: z.enum(PaymentStatus),
  failure: z.enum(PaymentFailure).nullable(),
  /** Always true: no real payment provider is connected. */
  simulated: z.boolean(),
  createdAt: z.iso.datetime(),
  /** When a pending prompt stops waiting. */
  expiresAt: z.iso.datetime().nullable(),
  paidAt: z.iso.datetime().nullable(),
  refundedAt: z.iso.datetime().nullable(),
});
export type Payment = z.infer<typeof paymentSchema>;

export const taskAttachmentSchema = z.object({
  name: z.string(),
  url: z.string(),
  size: z.number().int(),
});
export type TaskAttachment = z.infer<typeof taskAttachmentSchema>;

export const RejectReason = {
  UNCLEAR_DESCRIPTION: 'UNCLEAR_DESCRIPTION',
  BUDGET_TOO_LOW: 'BUDGET_TOO_LOW',
  NOT_ALLOWED: 'NOT_ALLOWED',
  OTHER: 'OTHER',
} as const;
export type RejectReason = (typeof RejectReason)[keyof typeof RejectReason];

export const employerTaskSchema = z.object({
  id: z.uuid(),
  /** "TSK-2026-0041". */
  reference: z.string(),
  title: z.string(),
  description: z.string(),
  skills: z.array(skillSchema),
  budgetRwf: z.number().int(),
  feeRwf: z.number().int(),
  deadlineDays: z.number().int().nullable(),
  /** Set from the start for a date; for days, when the task goes live. */
  deadlineOn: z.iso.date().nullable(),
  attachments: z.array(taskAttachmentSchema),
  status: z.enum(TaskStatus),
  rejectReason: z.enum(RejectReason).nullable(),
  rejectMessage: z.string().nullable(),
  createdAt: z.iso.datetime(),
  submittedAt: z.iso.datetime().nullable(),
  approvedAt: z.iso.datetime().nullable(),
  /** The latest payment attempt. */
  payment: paymentSchema.nullable(),
});
export type EmployerTask = z.infer<typeof employerTaskSchema>;
export const employerTaskResponseSchema = z.object({ task: employerTaskSchema });

/** What M5 needs: the fee rules and the skills to pick from. */
export const postingInfoSchema = z.object({
  fees: marketplaceFeesSchema,
  employer: z.object({ name: z.string(), logoUrl: z.string().nullable() }),
});
export type PostingInfo = z.infer<typeof postingInfoSchema>;

export const startPaymentSchema = z
  .object({
    method: z.enum(FeePaymentMethod),
    phone: rwandaPhoneSchema.optional(),
  })
  .superRefine((value, ctx) => {
    if (value.method === FeePaymentMethod.CARD) return;
    if (!value.phone) {
      ctx.addIssue({ code: 'custom', path: ['phone'], message: 'Enter your mobile money number.' });
      return;
    }
    const local = value.phone.replace(/^\+?250/, '0').replace(/^7/, '07');
    const mtn = /^07[89]/.test(local);
    const airtel = /^07[23]/.test(local);
    if (value.method === FeePaymentMethod.MTN_MOMO && !mtn) {
      ctx.addIssue({
        code: 'custom',
        path: ['phone'],
        message: 'Enter an MTN number (078 or 079).',
      });
    }
    if (value.method === FeePaymentMethod.AIRTEL_MONEY && !airtel) {
      ctx.addIssue({
        code: 'custom',
        path: ['phone'],
        message: 'Enter an Airtel number (072 or 073).',
      });
    }
  });
export type StartPaymentInput = z.input<typeof startPaymentSchema>;

/** The simulated phone prompt or checkout page's answer. */
export const SimulatedAnswer = { APPROVE: 'APPROVE', DECLINE: 'DECLINE' } as const;
export type SimulatedAnswer = (typeof SimulatedAnswer)[keyof typeof SimulatedAnswer];
export const simulatedAnswerSchema = z.object({ answer: z.enum(SimulatedAnswer) });

export const paymentResponseSchema = z.object({ payment: paymentSchema });

/** The printable receipt (FR-EMP-04). */
export const receiptSchema = z.object({
  payment: paymentSchema,
  task: z.object({ reference: z.string(), title: z.string(), budgetRwf: z.number().int() }),
  employer: z.object({ name: z.string(), tin: z.string().nullable() }),
});
export type Receipt = z.infer<typeof receiptSchema>;
export const receiptResponseSchema = z.object({ receipt: receiptSchema });

// ── AD4 Task approvals (FR-ADM-04) ───────────────────────────────────────

export const TaskReviewTab = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
} as const;
export type TaskReviewTab = (typeof TaskReviewTab)[keyof typeof TaskReviewTab];

export const ADMIN_TASKS_PAGE_SIZE = 25;

export const adminTaskListQuerySchema = z.object({
  tab: z.enum(TaskReviewTab).default(TaskReviewTab.PENDING),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
export type AdminTaskListQuery = z.input<typeof adminTaskListQuerySchema>;

export const adminTaskSummarySchema = z.object({
  id: z.uuid(),
  reference: z.string(),
  title: z.string(),
  employer: z.object({ id: z.uuid(), name: z.string(), logoUrl: z.string().nullable() }),
  budgetRwf: z.number().int(),
  feeRwf: z.number().int(),
  /** Whether the fee was paid and not refunded. */
  feePaid: z.boolean(),
  skills: z.array(skillSchema),
  status: z.enum(TaskStatus),
  submittedAt: z.iso.datetime().nullable(),
  reviewedAt: z.iso.datetime().nullable(),
});
export type AdminTaskSummary = z.infer<typeof adminTaskSummarySchema>;

export const adminTaskListResponseSchema = z.object({
  tasks: z.array(adminTaskSummarySchema),
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
  counts: z.object({
    PENDING: z.number().int(),
    APPROVED: z.number().int(),
    REJECTED: z.number().int(),
  }),
});
export type AdminTaskListResponse = z.infer<typeof adminTaskListResponseSchema>;

export const adminTaskDetailSchema = adminTaskSummarySchema.extend({
  description: z.string(),
  deadlineDays: z.number().int().nullable(),
  deadlineOn: z.iso.date().nullable(),
  attachments: z.array(taskAttachmentSchema),
  rejectReason: z.enum(RejectReason).nullable(),
  rejectMessage: z.string().nullable(),
  reviewedBy: z.string().nullable(),
  payment: paymentSchema.nullable(),
  employerDetails: z.object({
    contactPerson: z.string(),
    email: z.string(),
    phone: z.string().nullable(),
    approvedAt: z.iso.datetime().nullable(),
    tasksPosted: z.number().int(),
  }),
});
export type AdminTaskDetail = z.infer<typeof adminTaskDetailSchema>;
export const adminTaskDetailResponseSchema = z.object({ task: adminTaskDetailSchema });

export const rejectTaskSchema = z
  .object({
    reason: z.enum(RejectReason, { error: 'Choose a reason.' }),
    message: z.string().trim().max(1000, 'Use at most 1,000 characters.').default(''),
  })
  .refine((value) => value.reason !== RejectReason.OTHER || value.message.length >= 10, {
    path: ['message'],
    message: 'Tell the employer what to change (at least 10 characters).',
  });
export type RejectTaskInput = z.input<typeof rejectTaskSchema>;

// ── AD6 Payments (FR-ADM-05) ──────────────────────────────────────────────

export const ADMIN_PAYMENTS_PAGE_SIZE = 25;

export const adminPaymentListQuerySchema = z.object({
  status: z.enum(PaymentStatus).optional(),
  method: z.enum(FeePaymentMethod).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
export type AdminPaymentListQuery = z.input<typeof adminPaymentListQuerySchema>;

export const adminPaymentSchema = paymentSchema.extend({
  employer: z.object({ id: z.uuid(), name: z.string() }),
  task: z.object({
    id: z.uuid(),
    reference: z.string(),
    title: z.string(),
    status: z.enum(TaskStatus),
  }),
  refundReason: z.enum(RefundReason).nullable(),
  refundNote: z.string().nullable(),
  /** Paid, and its task is not live yet or was turned down (SRD Q3). */
  refundable: z.boolean(),
});
export type AdminPayment = z.infer<typeof adminPaymentSchema>;

export const adminPaymentListResponseSchema = z.object({
  payments: z.array(adminPaymentSchema),
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
  totals: z.object({
    collectedRwf: z.number().int(),
    pendingRwf: z.number().int(),
    failedCount: z.number().int(),
    refundedCount: z.number().int(),
  }),
});
export type AdminPaymentListResponse = z.infer<typeof adminPaymentListResponseSchema>;

export const refundPaymentSchema = z
  .object({
    reason: z.enum(RefundReason, { error: 'Choose a reason.' }),
    note: z.string().trim().max(500, 'Use at most 500 characters.').default(''),
  })
  .refine((value) => value.reason !== RefundReason.OTHER || value.note.length >= 5, {
    path: ['note'],
    message: 'Say why (at least 5 characters).',
  });
export type RefundPaymentInput = z.input<typeof refundPaymentSchema>;
