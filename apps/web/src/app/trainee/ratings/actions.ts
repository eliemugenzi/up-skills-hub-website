'use server';

import { type RateInput, rateSchema } from '@up-skills-hub/shared';
import { z } from 'zod';
import { adminCall, invalidInput, notFoundResult } from '@/lib/admin/action-call';

/** T5 (FR-HIR-05, FR-TRN-06): the trainee rates the employer of a completed task. */

const idSchema = z.uuid();

export async function rateEmployerAction(taskId: string, input: RateInput, edit: boolean) {
  if (!idSchema.safeParse(taskId).success) return notFoundResult();
  const parsed = rateSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  const options = { params: { path: { taskId } }, body: input as never };
  const result = await adminCall(
    (api) =>
      edit
        ? api.PATCH('/api/ratings/tasks/{taskId}', options)
        : api.POST('/api/ratings/tasks/{taskId}', options),
    '/trainee',
  );
  return result.ok ? { ok: true as const } : result;
}
