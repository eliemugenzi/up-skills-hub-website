import {
  detectUploadType,
  PAYMENT_PROOF_UPLOAD,
  RECOMMENDATION_LETTER_UPLOAD,
  type RegistrationFileField,
} from '@up-skills-hub/shared';

/** The part of an uploaded file the checks need (a Multer memory-storage file has these). */
export interface UploadedFile {
  buffer: Buffer;
  size: number;
}

export interface AcceptedFile {
  field: RegistrationFileField;
  buffer: Buffer;
  /** The type read from the file's bytes, never the browser's claim. */
  contentType: 'image/png' | 'image/jpeg' | 'application/pdf';
  extension: 'png' | 'jpg' | 'pdf';
}

const RULES = {
  paymentProof: PAYMENT_PROOF_UPLOAD,
  recommendationLetter: RECOMMENDATION_LETTER_UPLOAD,
} as const;

const EXTENSIONS = { 'image/png': 'png', 'image/jpeg': 'jpg', 'application/pdf': 'pdf' } as const;

export type FileProblem = { path: [RegistrationFileField]; message: string };

/**
 * P4 uploads, checked again on the server: the payment screenshot is a PNG,
 * JPG or PDF and the recommendation letter a PDF, each at most 5 MB, judged
 * by the file's bytes. The letter counts only for the internship track; for
 * anyone else it is dropped, not stored.
 */
export function checkRegistrationFiles(
  files: Partial<Record<RegistrationFileField, UploadedFile | undefined>>,
  { academicInternship }: { academicInternship: boolean },
): { accepted: AcceptedFile[]; problems: FileProblem[] } {
  const accepted: AcceptedFile[] = [];
  const problems: FileProblem[] = [];
  for (const field of Object.keys(RULES) as RegistrationFileField[]) {
    const file = files[field];
    if (!file || file.size === 0) continue;
    if (field === 'recommendationLetter' && !academicInternship) continue;
    const rule = RULES[field];
    const type = detectUploadType(new Uint8Array(file.buffer.subarray(0, 8)));
    if (!type || !(rule.mimeTypes as readonly string[]).includes(type)) {
      problems.push({
        path: [field],
        message: field === 'paymentProof' ? 'Upload a PNG, JPG or PDF file.' : 'Upload a PDF file.',
      });
    } else if (file.size > rule.maxBytes) {
      problems.push({ path: [field], message: 'The file is larger than 5 MB.' });
    } else {
      accepted.push({ field, buffer: file.buffer, contentType: type, extension: EXTENSIONS[type] });
    }
  }
  return { accepted, problems };
}
