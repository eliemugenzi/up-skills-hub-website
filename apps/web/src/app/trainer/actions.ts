'use server';

import { updateAdminAccountSchema } from '@up-skills-hub/shared';
import { adminCall, invalidInput } from '@/lib/admin/action-call';

/** /trainer/account: the trainer's own name (the API checks the role). */
export async function updateTrainerAccountAction(input: unknown) {
  const parsed = updateAdminAccountSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) => api.PATCH('/api/trainer/account', { body: parsed.data }), '/trainer');
}
