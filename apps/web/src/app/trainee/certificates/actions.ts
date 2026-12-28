'use server';

import { type CertificateRequest } from '@up-skills-hub/shared';
import { z } from 'zod';
import { adminCall, notFoundResult } from '@/lib/admin/action-call';

/** FR-CRT-08: cancel an open request (the API checks it is theirs and still open). */
export async function cancelRequestAction(id: string) {
  if (!z.uuid().safeParse(id).success) return notFoundResult();
  return adminCall<{ request: CertificateRequest }>(
    (api) =>
      api.POST('/api/trainee/certificate-requests/{id}/cancel', { params: { path: { id } } }),
    '/trainee',
  );
}
