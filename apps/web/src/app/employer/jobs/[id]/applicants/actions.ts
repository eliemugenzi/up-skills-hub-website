'use server';

import {
  type HireApplicantInput,
  hireApplicantSchema,
  type ReviewApplicationInput,
  reviewApplicationSchema,
} from '@up-skills-hub/shared';
import { z } from 'zod';
import { adminCall, invalidInput, notFoundResult } from '@/lib/admin/action-call';

/*
 * E3 (FR-EMP-03, FR-HIR-01). The API checks the employer owns the task, that
 * it is still open, and the application's state before changing anything.
 */

const idSchema = z.uuid();

export async function reviewApplicationAction(id: string, input: ReviewApplicationInput) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  const parsed = reviewApplicationSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall(
    (api) =>
      api.PATCH('/api/employer/applications/{id}', {
        params: { path: { id } },
        body: parsed.data,
      }),
    '/employer',
  );
}

export async function hireApplicantAction(id: string, input: HireApplicantInput) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  const parsed = hireApplicantSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall(
    (api) =>
      api.POST('/api/employer/applications/{id}/hire', {
        params: { path: { id } },
        body: parsed.data,
      }),
    '/employer',
  );
}
