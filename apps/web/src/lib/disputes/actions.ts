'use server';

import { openDisputeSchema } from '@up-skills-hub/shared';
import { z } from 'zod';
import { adminCall, invalidInput, notFoundResult } from '@/lib/admin/action-call';

const idSchema = z.uuid();
const sideSchema = z.enum(['employer', 'trainee']);

/**
 * FR-HIR-07: the employer or the hired trainee opens a dispute. The API
 * checks they belong to the task, the 14-day window and that none is open.
 */
export async function openDisputeAction(taskId: string, side: unknown, input: unknown) {
  if (!idSchema.safeParse(taskId).success) return notFoundResult();
  const dashboard = sideSchema.safeParse(side);
  if (!dashboard.success) return notFoundResult();
  const parsed = openDisputeSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall(
    (api) =>
      api.POST('/api/tasks/{id}/dispute', { params: { path: { id: taskId } }, body: parsed.data }),
    `/${dashboard.data}`,
  );
}
