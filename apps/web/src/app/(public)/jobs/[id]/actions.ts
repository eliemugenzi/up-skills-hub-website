'use server';

import { applyForTaskSchema } from '@up-skills-hub/shared';
import { z } from 'zod';
import { adminCall, invalidInput, notFoundResult } from '@/lib/admin/action-call';

/*
 * M4 applying (FR-JOB-03, FR-JOB-04). The API checks again that the user is
 * a trainee or intern, that the task is still taking applications and that
 * they haven't applied already.
 */

const idSchema = z.uuid();

export async function applyAction(taskId: string, input: unknown) {
  if (!idSchema.safeParse(taskId).success) return notFoundResult();
  const parsed = applyForTaskSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall(
    (api) =>
      api.POST('/api/trainee/jobs/{id}/application', {
        params: { path: { id: taskId } },
        body: parsed.data,
      }),
    `/jobs/${taskId}`,
  );
}

export async function withdrawAction(taskId: string) {
  if (!idSchema.safeParse(taskId).success) return notFoundResult();
  return adminCall(
    (api) => api.DELETE('/api/trainee/jobs/{id}/application', { params: { path: { id: taskId } } }),
    `/jobs/${taskId}`,
  );
}
