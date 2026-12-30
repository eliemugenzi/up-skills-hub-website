import { z } from 'zod';
import { MEMBER_ID_PATTERN, MemberKind } from '../auth/index.js';
import { type CourseCategory } from '../content/index.js';
import { isoDateSchema, type InternshipTrack } from '../leads/index.js';

/*
 * Certificates of completion (docs/certificate-generation.md, FR-CRT-18..37).
 * Decided on 28 Dec 2026: a certificate's number is its holder's Trainee or
 * Intern ID, with nothing added, so one person's certificates for several
 * programs share a number. Each enrolment has at most one valid certificate;
 * a revoked one stays on record, and verifying the number lists them all.
 */

export const CertificateStatus = {
  VALID: 'VALID',
  REVOKED: 'REVOKED',
} as const;
export type CertificateStatus = (typeof CertificateStatus)[keyof typeof CertificateStatus];
export const CERTIFICATE_STATUSES = Object.values(CertificateStatus);

export const CERTIFICATES_PAGE_SIZE = 25;
export const CERTIFICATE_NAME_MAX = 80;
export const CERTIFICATE_LABEL_MAX = 160;
export const CERTIFICATE_REASON_MAX = 300;

/** FR-CRT-19: what goes before the program in the label. */
export const CERTIFICATE_LABEL_PREFIXES = {
  TRAINING: 'Training Program',
  LANGUAGE: 'Language Program',
  INTERNSHIP: 'Academic Internship',
} as const;

const text = (max: number, message: string) => z.string().trim().min(1, message).max(max);
const reasonSchema = text(CERTIFICATE_REASON_MAX, 'Give a reason.');

/** The fields printed on a certificate that staff can set or correct. */
const certificateFieldsSchema = z
  .object({
    recipientName: text(CERTIFICATE_NAME_MAX, 'Enter the name to print.'),
    programLabel: text(CERTIFICATE_LABEL_MAX, 'Enter the program label.'),
    startDate: isoDateSchema,
    endDate: isoDateSchema,
  })
  .refine((value) => value.endDate >= value.startDate, {
    message: 'The end date must be on or after the start date.',
    path: ['endDate'],
  });

/** FR-CRT-33: issue a certificate without a request, for one of a person's programs. */
export const generateCertificateSchema = certificateFieldsSchema.and(
  z.object({
    enrolmentId: z.uuid('Choose the program.'),
    issueDate: isoDateSchema,
  }),
);
export type GenerateCertificateInput = z.infer<typeof generateCertificateSchema>;

/** The live preview takes the same fields; the enrolment gives the number. */
export const previewCertificateSchema = z.object({
  enrolmentId: z.uuid().optional(),
  certificateId: z.uuid().optional(),
  recipientName: z.string().trim().max(CERTIFICATE_NAME_MAX).default(''),
  programLabel: z.string().trim().max(CERTIFICATE_LABEL_MAX).default(''),
  startDate: isoDateSchema.optional(),
  endDate: isoDateSchema.optional(),
  issueDate: isoDateSchema.optional(),
});
export type PreviewCertificateInput = z.input<typeof previewCertificateSchema>;

/** FR-CRT-34: correct a certificate; the number stays and a new PDF replaces the old one. */
export const editCertificateSchema = certificateFieldsSchema.and(
  z.object({ reason: reasonSchema }),
);
export type EditCertificateInput = z.infer<typeof editCertificateSchema>;

/** FR-CRT-35: revoke, or undo a revocation; both need a reason. */
export const certificateReasonSchema = z.object({ reason: reasonSchema });
export type CertificateReasonInput = z.infer<typeof certificateReasonSchema>;

export const certificateListQuerySchema = z.object({
  /** Certificate number (= Trainee/Intern ID), name or Trainee/Intern ID. */
  q: z.string().trim().max(100).optional(),
  program: z.uuid().optional(),
  kind: z.enum(MemberKind).optional(),
  status: z.enum(CertificateStatus).optional(),
  from: isoDateSchema.optional(),
  to: isoDateSchema.optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
export type CertificateListQuery = Omit<z.input<typeof certificateListQuerySchema>, 'page'> & {
  page?: number;
};

const personRefSchema = z.object({ id: z.uuid(), name: z.string() });

export const certificateSchema = z.object({
  id: z.uuid(),
  /** Printed as "Certificate ID": the holder's Trainee or Intern ID. */
  number: z.string(),
  traineeId: z.uuid(),
  kind: z.enum(MemberKind),
  recipientName: z.string(),
  programId: z.uuid(),
  programLabel: z.string(),
  startDate: isoDateSchema,
  endDate: isoDateSchema,
  issueDate: isoDateSchema,
  status: z.enum(CertificateStatus),
  issuedBy: personRefSchema.nullable(),
  revokedAt: z.iso.datetime().nullable(),
  /** Staff only; the public verification page never shows it (FR-CRT-40). */
  revokeReason: z.string().nullable(),
  version: z.number().int(),
  updatedAt: z.iso.datetime(),
});
export type Certificate = z.infer<typeof certificateSchema>;

export const certificateListResponseSchema = z.object({
  certificates: z.array(certificateSchema),
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
  /** Every certificate issued, for the tab ("All certificates (128)"). */
  allCount: z.number().int(),
  /** Programs that have certificates, for the filter. */
  programs: z.array(z.object({ id: z.uuid(), name: z.string() })),
});
export type CertificateListResponse = z.infer<typeof certificateListResponseSchema>;

export const CertificateEvent = {
  ISSUED: 'ISSUED',
  EDITED: 'EDITED',
  REVOKED: 'REVOKED',
  RESTORED: 'RESTORED',
} as const;
export type CertificateEvent = (typeof CertificateEvent)[keyof typeof CertificateEvent];

/** One step in a certificate's history; ISSUED and EDITED each come with a PDF version. */
export const certificateVersionSchema = z.object({
  id: z.uuid(),
  event: z.enum(CertificateEvent),
  /** The PDF version this step produced; null for revoke and restore. */
  version: z.number().int().nullable(),
  at: z.iso.datetime(),
  by: personRefSchema.nullable(),
  reason: z.string().nullable(),
  /** Edited fields: { recipientName: { from, to } }. */
  changes: z.record(z.string(), z.object({ from: z.string(), to: z.string() })),
});
export type CertificateVersion = z.infer<typeof certificateVersionSchema>;

export const certificateDetailSchema = z.object({
  certificate: certificateSchema,
  history: z.array(certificateVersionSchema),
});
export type CertificateDetail = z.infer<typeof certificateDetailSchema>;

/** FR-CRT-33: someone a certificate can be generated for, with their programs. */
export const certificateCandidateSchema = z.object({
  traineeId: z.uuid(),
  fullName: z.string(),
  memberId: z.string(),
  kind: z.enum(MemberKind),
  enrolments: z.array(
    z.object({
      enrolmentId: z.uuid(),
      programName: z.string(),
      /** FR-CRT-19 label, ready to print. */
      programLabel: z.string(),
      startedOn: isoDateSchema,
      completedOn: isoDateSchema.nullable(),
      /** A valid certificate already exists for it: revoke that one first. */
      hasValidCertificate: z.boolean(),
    }),
  ),
});
export type CertificateCandidate = z.infer<typeof certificateCandidateSchema>;

export const certificateCandidatesQuerySchema = z.object({
  q: z.string().trim().min(2).max(100),
});
export const certificateCandidatesResponseSchema = z.object({
  candidates: z.array(certificateCandidateSchema),
});
export type CertificateCandidatesResponse = z.infer<typeof certificateCandidatesResponseSchema>;

export const certificatePreviewResponseSchema = z.object({
  /** The certificate page as a standalone HTML document (the same one printed to PDF). */
  html: z.string(),
});
export type CertificatePreviewResponse = z.infer<typeof certificatePreviewResponseSchema>;

/** FR-CRT-19 and CQ4: the internship areas as printed on certificates. */
export const CERTIFICATE_TRACK_NAMES: Record<InternshipTrack, string> = {
  ICT: 'ICT & Technology',
  BM: 'Business & Management',
  OF: 'Other Fields',
};

/**
 * FR-CRT-19: the label printed for an enrolment, e.g. "Training Program / Web
 * Design", "Language Program / English B1", "Academic Internship / ICT & Technology".
 */
export function certificateLabel(input: {
  programName: string;
  category: CourseCategory;
  optionLabel: string | null;
  track: InternshipTrack | null;
}): string {
  if (input.category === 'ACADEMIC_INTERNSHIP') {
    const area = input.track ? CERTIFICATE_TRACK_NAMES[input.track] : input.programName;
    return `${CERTIFICATE_LABEL_PREFIXES.INTERNSHIP} / ${area}`;
  }
  if (input.category === 'LANGUAGES_EXAMS') {
    return `${CERTIFICATE_LABEL_PREFIXES.LANGUAGE} / ${input.optionLabel ?? input.programName}`;
  }
  const name = input.optionLabel
    ? `${input.programName} (${input.optionLabel})`
    : input.programName;
  return `${CERTIFICATE_LABEL_PREFIXES.TRAINING} / ${name}`;
}

/* ------------------------------------------------------------------ */
/* Public verification, S7 (FR-CRT-38..43)                            */
/* ------------------------------------------------------------------ */

/** Example shown on /verify and in its "not found" hint. */
export const CERTIFICATE_NUMBER_EXAMPLE = 'USH-2026-TRA-WD-000504';

/**
 * A typed or scanned certificate number in its stored form (FR-CRT-42):
 * spaces removed, upper case, and typographic dashes (– —) read as "-",
 * since people copy numbers out of PDFs and messages.
 */
export function normaliseCertificateNumber(input: string): string {
  return input
    .trim()
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/\s+/g, '')
    .toUpperCase()
    .slice(0, 40);
}

/** Whether a normalised number has the Trainee/Intern ID shape certificates carry. */
export function isCertificateNumber(value: string): boolean {
  return MEMBER_ID_PATTERN.test(value);
}

/**
 * The number from a scanned QR: either a /verify/{number} link (ours, any
 * host, since staging and production differ) or a bare number. Null when the
 * code holds something else, so the scanner can say it isn't one of ours.
 */
export function certificateNumberFromScan(text: string): string | null {
  const raw = text.trim();
  const fromLink = /\/verify\/([^/?#\s]+)/i.exec(raw)?.[1];
  let candidate = raw;
  if (fromLink) {
    try {
      candidate = decodeURIComponent(fromLink);
    } catch {
      return null;
    }
  }
  const number = normaliseCertificateNumber(candidate);
  return isCertificateNumber(number) ? number : null;
}

/**
 * One certificate as anyone may see it (FR-CRT-39, FR-CRT-40): name,
 * course, issue date and status, with the revocation date but never the
 * reason, and nothing else about the person (FR-CRT-43).
 */
export const certificateVerificationItemSchema = z.object({
  recipientName: z.string(),
  programLabel: z.string(),
  issueDate: isoDateSchema,
  status: z.enum(CertificateStatus),
  revokedAt: z.iso.datetime().nullable(),
});
export type CertificateVerificationItem = z.infer<typeof certificateVerificationItemSchema>;

/**
 * Everything issued under a number, newest first; empty when nothing was
 * (decided 28 Dec 2026: the number is the holder's member ID, so it can
 * cover several certificates, and IDs without a certificate say "not found").
 */
export const certificateVerificationSchema = z.object({
  number: z.string(),
  certificates: z.array(certificateVerificationItemSchema),
});
export type CertificateVerification = z.infer<typeof certificateVerificationSchema>;

/* ------------------------------------------------------------------ */
/* The holder's own certificates, T8 and T10 (FR-CRT-25..30)          */
/* ------------------------------------------------------------------ */

export const myCertificateSchema = z.object({
  id: z.uuid(),
  number: z.string(),
  recipientName: z.string(),
  programLabel: z.string(),
  startDate: isoDateSchema,
  endDate: isoDateSchema,
  issueDate: isoDateSchema,
  status: z.enum(CertificateStatus),
  revokedAt: z.iso.datetime().nullable(),
  /** Shown to the holder on a revoked certificate (FR-CRT-30). */
  revokeReason: z.string().nullable(),
  /** The public /verify link printed in the QR code. */
  verifyUrl: z.url(),
  /** Changes with each edit, so cached previews refresh. */
  version: z.number().int(),
});
export type MyCertificate = z.infer<typeof myCertificateSchema>;

export const myCertificatesResponseSchema = z.object({
  certificates: z.array(myCertificateSchema),
});
export type MyCertificatesResponse = z.infer<typeof myCertificatesResponseSchema>;

export const myCertificateDetailSchema = z.object({
  certificate: myCertificateSchema,
  /** The QR code as an SVG drawn by the API (the same one printed on the PDF). */
  qrSvg: z.string(),
});
export type MyCertificateDetail = z.infer<typeof myCertificateDetailSchema>;
