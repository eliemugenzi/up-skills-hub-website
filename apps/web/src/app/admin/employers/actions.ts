'use server';

import { rejectEmployerSchema } from '@up-skills-hub/shared';
import { z } from 'zod';
import { adminCall, invalidInput, notFoundResult } from '@/lib/admin/action-call';

/*
 * AD3 actions on employer requests and accounts (FR-ADM-02). Each checks its
 * input with the shared schema, then calls the API, which checks the admin
 * role and every rule again, emails the employer and writes the audit log.
 */

const idSchema = z.uuid();

export type EmployerAction = 'approve' | 'deactivate' | 'reactivate' | 'resend-login';

export async function employerAction(id: string, action: EmployerAction) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  const path = { id };
  return adminCall((api) => {
    switch (action) {
      case 'approve':
        return api.POST('/api/admin/employers/{id}/approve', { params: { path } });
      case 'deactivate':
        return api.POST('/api/admin/employers/{id}/deactivate', { params: { path } });
      case 'reactivate':
        return api.POST('/api/admin/employers/{id}/reactivate', { params: { path } });
      default:
        return api.POST('/api/admin/employers/{id}/resend-login', { params: { path } });
    }
  });
}

export async function rejectEmployerAction(id: string, input: unknown) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  const parsed = rejectEmployerSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) =>
    api.POST('/api/admin/employers/{id}/reject', { params: { path: { id } }, body: parsed.data }),
  );
}
