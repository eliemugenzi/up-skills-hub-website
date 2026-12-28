'use server';

import {
  changePasswordSchema,
  inviteAdminSchema,
  inviteTrainerSchema,
  maintenanceInputSchema,
  marketplaceFeesSchema,
  updateAdminAccountSchema,
  updateTrainerSchema,
} from '@up-skills-hub/shared';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { adminCall, invalidInput, notFoundResult } from '@/lib/admin/action-call';
import { parseSetCookies } from '@/lib/auth/set-cookie';

/*
 * AD11 Settings actions (FR-ADM-10). Each checks its input with the shared
 * schema, then calls the API, which checks the admin role and every rule
 * again (never yourself, statuses), sends the emails and writes the audit log.
 */

const idSchema = z.uuid();

export type AdminUserAction = 'resend-login' | 'deactivate' | 'reactivate';

export async function inviteAdminAction(input: unknown) {
  const parsed = inviteAdminSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) => api.POST('/api/admin/users', { body: parsed.data }));
}

export async function adminUserAction(id: string, action: AdminUserAction) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  const path = { id };
  return adminCall((api) => {
    switch (action) {
      case 'resend-login':
        return api.POST('/api/admin/users/{id}/resend-login', { params: { path } });
      case 'deactivate':
        return api.POST('/api/admin/users/{id}/deactivate', { params: { path } });
      default:
        return api.POST('/api/admin/users/{id}/reactivate', { params: { path } });
    }
  });
}

export async function updateAccountAction(input: unknown) {
  const parsed = updateAdminAccountSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) => api.PATCH('/api/admin/account', { body: parsed.data }));
}

/**
 * The API signs out every other session and issues a new access token for
 * this one; copy it onto the web origin so this browser stays signed in.
 */
export async function changePasswordAction(input: unknown) {
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall(async (api) => {
    const result = await api.POST('/api/auth/password/change', { body: parsed.data });
    if (result.response.ok) {
      const jar = await cookies();
      for (const cookie of parseSetCookies(result.response)) {
        if (cookie.value) jar.set(cookie.name, cookie.value, cookie.options);
      }
    }
    return result;
  });
}

/** AD11 Fees (FR-ADM-05): the posting fee rules, recorded in the change history. */
export async function saveFeesAction(input: unknown) {
  const parsed = marketplaceFeesSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) => api.PUT('/api/admin/settings/fees', { body: parsed.data }));
}

/** S5: maintenance mode on or off, with the expected return and what's changing. */
export async function saveMaintenanceAction(input: unknown) {
  const parsed = maintenanceInputSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) => api.PUT('/api/admin/settings/maintenance', { body: parsed.data }));
}

// ── Trainers (SRD 5.2, FR-ADM-14) ────────────────────────────────────────

export type TrainerAction = 'resend-login' | 'deactivate' | 'reactivate';

export async function inviteTrainerAction(input: unknown) {
  const parsed = inviteTrainerSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) => api.POST('/api/admin/trainers', { body: parsed.data }));
}

export async function updateTrainerAction(id: string, input: unknown) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  const parsed = updateTrainerSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) =>
    api.PATCH('/api/admin/trainers/{id}', { params: { path: { id } }, body: parsed.data }),
  );
}

export async function trainerAction(id: string, action: TrainerAction) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  const path = { id };
  return adminCall((api) => {
    switch (action) {
      case 'resend-login':
        return api.POST('/api/admin/trainers/{id}/resend-login', { params: { path } });
      case 'deactivate':
        return api.POST('/api/admin/trainers/{id}/deactivate', { params: { path } });
      default:
        return api.POST('/api/admin/trainers/{id}/reactivate', { params: { path } });
    }
  });
}
