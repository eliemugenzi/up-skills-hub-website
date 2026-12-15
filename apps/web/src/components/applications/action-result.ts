import { type UploadProblem } from './pdf-upload';

/**
 * What an application server action returns to its form. `invalid` means the
 * server's validation refused the input; `failed` means it could not be sent.
 */
export type ApplicationActionResult =
  | { ok: true }
  | {
      ok: false;
      reason: 'invalid' | 'failed';
      files?: { cv?: UploadProblem; letter?: UploadProblem; paymentProof?: UploadProblem };
    };
