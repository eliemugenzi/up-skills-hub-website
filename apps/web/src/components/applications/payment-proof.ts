import { PAYMENT_PROOF_UPLOAD } from '@up-skills-hub/shared';
import { type UploadProblem } from './pdf-upload';

/**
 * P4: the optional payment screenshot must be a PNG, JPG or PDF of at most
 * 5 MB. Runs in the browser when a file is chosen and again in the server
 * action, which never trusts the browser's check.
 */
export function checkPaymentProof(file: File | null | undefined): UploadProblem | null {
  if (!file || file.size === 0) return null;
  if (!(PAYMENT_PROOF_UPLOAD.mimeTypes as readonly string[]).includes(file.type)) return 'type';
  if (file.size > PAYMENT_PROOF_UPLOAD.maxBytes) return 'size';
  return null;
}

/** Server-side extra: the file's first bytes must match a PNG, JPEG or PDF, whatever its declared type. */
export async function looksLikePaymentProof(file: File): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const starts = (bytes: number[]) => bytes.every((byte, index) => head[index] === byte);
  return (
    starts([0x89, 0x50, 0x4e, 0x47]) || // PNG
    starts([0xff, 0xd8, 0xff]) || // JPEG
    starts([0x25, 0x50, 0x44, 0x46, 0x2d]) // %PDF-
  );
}
