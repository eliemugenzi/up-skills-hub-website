'use server';

import {
  type CertificateRequest,
  trainerDecisionSchema,
  updateAdminAccountSchema,
} from '@up-skills-hub/shared';
import { z } from 'zod';
import { adminCall, invalidInput, notFoundResult } from '@/lib/admin/action-call';

/** /trainer/account: the trainer's own name (the API checks the role). */
export async function updateTrainerAccountAction(input: unknown) {
  const parsed = updateAdminAccountSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) => api.PATCH('/api/trainer/account', { body: parsed.data }), '/trainer');
}

/** TR1 (FR-CRT-12): approve for the admin, ask for changes or reject. */
export async function trainerDecisionAction(id: string, input: unknown) {
  if (!z.uuid().safeParse(id).success) return notFoundResult();
  const parsed = trainerDecisionSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall<{ request: CertificateRequest }>(
    (api) =>
      api.POST('/api/trainer/requests/{id}/decision', {
        params: { path: { id } },
        body: parsed.data,
      }),
    '/trainer',
  );
}
