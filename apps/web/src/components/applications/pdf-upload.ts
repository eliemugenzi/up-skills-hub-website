import { RECOMMENDATION_LETTER_UPLOAD } from '@up-skills-hub/shared';

/** Why an uploaded file was refused; the form shows a message for each. */
export type UploadProblem = 'required' | 'type' | 'size';

/**
 * FR-INT-03: an intern's recommendation letter must be a PDF of at most
 * 5 MB. Runs in the browser when a file is chosen and again in the
 * server action, which never trusts the browser's check.
 */
export function checkPdfUpload(
  file: File | null | undefined,
  { required }: { required: boolean },
): UploadProblem | null {
  if (!file || file.size === 0) return required ? 'required' : null;
  const isPdfType = (RECOMMENDATION_LETTER_UPLOAD.mimeTypes as readonly string[]).includes(
    file.type,
  );
  if (!isPdfType) return 'type';
  if (file.size > RECOMMENDATION_LETTER_UPLOAD.maxBytes) return 'size';
  return null;
}

/** Server-side extra: a real PDF starts with "%PDF-", whatever its declared type. */
export async function looksLikePdf(file: File): Promise<boolean> {
  const head = await file.slice(0, 5).text();
  return head === '%PDF-';
}
