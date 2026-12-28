'use server';
import {
  adminDecisionSchema,
  type CertificateRequest,
  certificateCandidatesQuerySchema,
  certificateReasonSchema,
  editCertificateSchema,
  generateCertificateSchema,
  previewCertificateSchema,
} from '@up-skills-hub/shared';
import { z } from 'zod';
import { adminCall, invalidInput, notFoundResult } from '@/lib/admin/action-call';

/*
 * AD15 Certificates actions (FR-CRT-33..35). Each checks its input with the
 * shared schema, then calls the API, which checks the admin role and every
 * rule again, prints the PDF, emails the holder and writes the audit log.
 */

const idSchema = z.uuid();
const REFRESH = '/admin/certificates';

export async function searchCandidatesAction(q: string) {
  const parsed = certificateCandidatesQuerySchema.safeParse({ q });
  if (!parsed.success) return invalidInput(parsed);
  return adminCall(
    (api) => api.GET('/api/admin/certificates/candidates', { params: { query: parsed.data } }),
    false,
  );
}

export async function previewCertificateAction(input: unknown) {
  const parsed = previewCertificateSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall(
    (api) => api.POST('/api/admin/certificates/preview', { body: parsed.data }),
    false,
  );
}

export async function generateCertificateAction(input: unknown) {
  const parsed = generateCertificateSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) => api.POST('/api/admin/certificates', { body: parsed.data }), REFRESH);
}

export async function getCertificateAction(id: string) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  return adminCall(
    (api) => api.GET('/api/admin/certificates/{id}', { params: { path: { id } } }),
    false,
  );
}

export async function editCertificateAction(id: string, input: unknown) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  const parsed = editCertificateSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall(
    (api) =>
      api.PATCH('/api/admin/certificates/{id}', { params: { path: { id } }, body: parsed.data }),
    REFRESH,
  );
}

export async function certificateStatusAction(
  id: string,
  action: 'revoke' | 'restore',
  input: unknown,
) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  const parsed = certificateReasonSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  const params = { path: { id } };
  return adminCall(
    (api) =>
      action === 'revoke'
        ? api.POST('/api/admin/certificates/{id}/revoke', { params, body: parsed.data })
        : api.POST('/api/admin/certificates/{id}/restore', { params, body: parsed.data }),
    REFRESH,
  );
}

/** AD15 Approval queue (FR-CRT-14): issue (with corrections), ask for changes or reject. */
export async function requestDecisionAction(id: string, input: unknown) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  const parsed = adminDecisionSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall<{ request: CertificateRequest }>(
    (api) =>
      api.POST('/api/admin/certificate-requests/{id}/decision', {
        params: { path: { id } },
        body: parsed.data,
      }),
    REFRESH,
  );
}
