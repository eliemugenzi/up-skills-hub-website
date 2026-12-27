'use server';

import { rejectTaskSchema } from '@up-skills-hub/shared';
import { z } from 'zod';
import { adminCall, invalidInput, notFoundResult } from '@/lib/admin/action-call';

/*
 * AD4 actions (FR-ADM-04). Each checks its input with the shared schema, then
 * calls the API, which checks the admin role and the task status machine
 * again, emails the employer, refunds the fee on rejection and audits it.
 */

const idSchema = z.uuid();

export async function approveTaskAction(id: string) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  return adminCall((api) =>
    api.POST('/api/admin/tasks/{id}/approve', { params: { path: { id } } }),
  );
}

export async function rejectTaskAction(id: string, input: unknown) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  const parsed = rejectTaskSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) =>
    api.POST('/api/admin/tasks/{id}/reject', { params: { path: { id } }, body: parsed.data }),
  );
}
