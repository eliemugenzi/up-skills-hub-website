'use server';

import { z } from 'zod';
import { adminCall, notFoundResult } from '@/lib/admin/action-call';

/*
 * E2 Cancel (FR-EMP-03). The API checks the employer owns the task and that
 * it can still be cancelled, refunds the fee while it waits for approval
 * (simulated) and tells applicants of an open task.
 */

const idSchema = z.uuid();

export async function cancelTaskAction(id: string) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  return adminCall(
    (api) => api.POST('/api/employer/tasks/{id}/cancel', { params: { path: { id } } }),
    '/employer',
  );
}
