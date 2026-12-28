import { z } from 'zod';
import { MemberKind } from '../auth/index.js';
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
