import 'server-only';
import {
  type ContactMessageInput,
  ErrorCode,
  type RegistrationFileField,
  type RegistrationInput,
  type ServiceRequestInput,
} from '@up-skills-hub/shared';
import { type ApplicationActionResult } from '@/components/applications/action-result';
import { serverApi } from '@/lib/api/server';
import { readApiError } from '@/lib/auth/api-error';

/*
 * Lead submissions: the registration for trainees and interns (FR-CRD-05,
 * FR-INT-03), service requests (FR-SRV-02) and contact messages (FR-CNT-02).
 * Server actions validate input with the shared schemas, then call these.
 *
 * Registrations go to the API, which stores them, emails a confirmation and
 * notifies the Admin team. Service requests and contact messages go to the
 * API's AD10 Inbox, which alerts every active admin by email.
 */

export type LeadResult = { ok: true } | { ok: false; message: string };

/**
 * POST /api/registrations as multipart: the registration as JSON in `data`,
 * plus the optional files. A refusal by the API's checks (a program no
 * longer offered, a file that is not what it claims) is `invalid`; anything
 * else (API down, server error) is `failed`.
 */
export async function submitRegistration(
  input: RegistrationInput,
  files: { paymentProof: File | null; recommendationLetter: File | null },
): Promise<ApplicationActionResult> {
  const body = new FormData();
  body.set('data', JSON.stringify(input));
  if (files.paymentProof) body.set('paymentProof', files.paymentProof);
  if (files.recommendationLetter) body.set('recommendationLetter', files.recommendationLetter);

  const api = await serverApi();
  const result = await api
    .POST('/api/registrations', {
      // The typed body describes the multipart fields; the FormData is what is sent.
      body: {} as never,
      bodySerializer: () => body,
    })
    .catch((cause: unknown) => {
      console.error('Registration could not reach the API.', cause);
      return null;
    });
  if (!result) return { ok: false, reason: 'failed' };
  if (result.response.ok) return { ok: true };

  const apiError = readApiError(result.error);
  if (apiError?.code !== ErrorCode.VALIDATION_FAILED && result.response.status !== 413) {
    console.error('Registration refused by the API.', result.response.status, apiError);
    return { ok: false, reason: 'failed' };
  }
  return { ok: false, reason: 'invalid', files: fileProblems(apiError?.details) };
}

/** File refusals in the API's error details, in the form's terms. */
function fileProblems(
  details: unknown,
): Partial<Record<RegistrationFileField, 'type' | 'size'>> | undefined {
  if (!Array.isArray(details)) return undefined;
  const files: Partial<Record<RegistrationFileField, 'type' | 'size'>> = {};
  for (const issue of details as { path?: unknown[]; message?: string }[]) {
    const field = issue.path?.[0];
    if (field === 'paymentProof' || field === 'recommendationLetter') {
      files[field] = issue.message?.includes('5 MB') ? 'size' : 'type';
    }
  }
  return Object.keys(files).length ? files : undefined;
}

/**
 * FR-SRV-02: POST /api/service-requests. Throws when the API refuses or cannot
 * be reached; the server action turns that into the form's error message.
 */
export async function submitServiceRequest(input: ServiceRequestInput): Promise<LeadResult> {
  const { response, error } = await (
    await serverApi()
  ).POST('/api/service-requests', { body: input });
  if (!response.ok)
    throw new Error(`Service request refused: ${response.status} ${JSON.stringify(error)}`);
  return { ok: true };
}

/** FR-CNT-02: POST /api/contact-messages. Throws like submitServiceRequest. */
export async function submitContactMessage(input: ContactMessageInput): Promise<LeadResult> {
  const { response, error } = await (
    await serverApi()
  ).POST('/api/contact-messages', { body: input });
  if (!response.ok)
    throw new Error(`Contact message refused: ${response.status} ${JSON.stringify(error)}`);
  return { ok: true };
}
