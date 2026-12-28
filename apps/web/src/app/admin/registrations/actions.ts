'use server';

import {
  cancelRegistrationSchema,
  enrolFromRegistrationSchema,
  type InternshipTrack,
  type EnrolFromRegistrationResponse,
  recordRegistrationPaymentSchema,
  registrationNotesSchema,
} from '@up-skills-hub/shared';
import { z } from 'zod';
import {
  type AdminActionResult,
  adminCall,
  invalidInput,
  notFoundResult,
} from '@/lib/admin/action-call';

export type RegistrationActionResult<T = undefined> = AdminActionResult<T>;

const idSchema = z.uuid();

/*
 * FR-ADM-07 actions on one registration. Each checks its input again here,
 * calls the API (which checks the admin role and the status rules), then
 * refreshes the page and the sidebar count.
 */

export async function recordPaymentAction(id: string, input: unknown) {
  const parsed = recordRegistrationPaymentSchema.safeParse(input);
  if (!idSchema.safeParse(id).success || !parsed.success) {
    return parsed.success ? notFoundResult() : invalidInput(parsed);
  }
  return adminCall((api) =>
    api.POST('/api/admin/registrations/{id}/payment', {
      params: { path: { id } },
      body: parsed.data,
    }),
  );
}

export async function confirmRegistrationAction(id: string) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  return adminCall((api) =>
    api.POST('/api/admin/registrations/{id}/confirm', { params: { path: { id } } }),
  );
}

export async function cancelRegistrationAction(id: string, input: unknown) {
  const parsed = cancelRegistrationSchema.safeParse(input);
  if (!idSchema.safeParse(id).success || !parsed.success) {
    return parsed.success ? notFoundResult() : invalidInput(parsed);
  }
  return adminCall((api) =>
    api.POST('/api/admin/registrations/{id}/cancel', {
      params: { path: { id } },
      body: parsed.data,
    }),
  );
}

export async function saveNotesAction(id: string, input: unknown) {
  const parsed = registrationNotesSchema.safeParse(input);
  if (!idSchema.safeParse(id).success || !parsed.success) {
    return parsed.success ? notFoundResult() : invalidInput(parsed);
  }
  return adminCall((api) =>
    api.PUT('/api/admin/registrations/{id}/notes', {
      params: { path: { id } },
      body: parsed.data,
    }),
  );
}

export async function createAccountAction(
  id: string,
  internshipTrack: InternshipTrack | null = null,
  /** FR-TRA-02: the trainer per program; programs left out get the suggestion. */
  trainers?: { programId: string; trainerId: string | null }[],
): Promise<RegistrationActionResult<EnrolFromRegistrationResponse>> {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  const body = enrolFromRegistrationSchema.safeParse({ internshipTrack, trainers });
  if (!body.success) return notFoundResult();
  return adminCall((api) =>
    api.POST('/api/admin/registrations/{id}/trainee', {
      params: { path: { id } },
      body: body.data,
    }),
  );
}
