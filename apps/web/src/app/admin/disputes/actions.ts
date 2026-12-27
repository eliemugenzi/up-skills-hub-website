'use server';

import { hideReviewSchema, resolveDisputeSchema } from '@up-skills-hub/shared';
import { z } from 'zod';
import { adminCall, invalidInput, notFoundResult } from '@/lib/admin/action-call';

/*
 * AD14 actions (FR-ADM-06, FR-HIR-07). Each checks its input with the shared
 * schema, then calls the API, which checks the admin role and the task status
 * machine again, emails both people and audits it.
 */

const idSchema = z.uuid();

export async function resolveDisputeAction(id: string, input: unknown) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  const parsed = resolveDisputeSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) =>
    api.POST('/api/admin/disputes/{id}/resolve', { params: { path: { id } }, body: parsed.data }),
  );
}

export async function hideReviewAction(id: string, input: unknown) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  const parsed = hideReviewSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) =>
    api.POST('/api/admin/reviews/{id}/hide', { params: { path: { id } }, body: parsed.data }),
  );
}

export async function restoreReviewAction(id: string) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  return adminCall((api) =>
    api.DELETE('/api/admin/reviews/{id}/hide', { params: { path: { id } } }),
  );
}
