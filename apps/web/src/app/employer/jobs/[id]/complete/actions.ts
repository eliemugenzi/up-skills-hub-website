'use server';

import {
  type CompleteTaskInput,
  completeTaskSchema,
  type RateInput,
  rateSchema,
} from '@up-skills-hub/shared';
import { z } from 'zod';
import { adminCall, invalidInput, notFoundResult } from '@/lib/admin/action-call';

/** E5 (FR-HIR-04, FR-HIR-05). The API checks the task is this employer's. */

const idSchema = z.uuid();

export async function completeTaskAction(taskId: string, input: CompleteTaskInput) {
  if (!idSchema.safeParse(taskId).success) return notFoundResult();
  const parsed = completeTaskSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  const result = await adminCall(
    (api) =>
      api.POST('/api/employer/tasks/{id}/complete', {
        params: { path: { id: taskId } },
        body: input as never,
      }),
    '/employer',
  );
  return result.ok ? { ok: true as const } : result;
}

export async function rateTraineeAction(taskId: string, input: RateInput, edit: boolean) {
  if (!idSchema.safeParse(taskId).success) return notFoundResult();
  const parsed = rateSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  const options = { params: { path: { taskId } }, body: input as never };
  const result = await adminCall(
    (api) =>
      edit
        ? api.PATCH('/api/ratings/tasks/{taskId}', options)
        : api.POST('/api/ratings/tasks/{taskId}', options),
    '/employer',
  );
  return result.ok ? { ok: true as const } : result;
}
