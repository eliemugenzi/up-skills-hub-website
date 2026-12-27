'use server';

import { z } from 'zod';
import { adminCall, notFoundResult } from '@/lib/admin/action-call';

/** T3 (FR-HIR-04, FR-TRN-04). The API checks the trainee is the one hired, or applied. */

const idSchema = z.uuid();

export async function markDoneAction(taskId: string) {
  if (!idSchema.safeParse(taskId).success) return notFoundResult();
  return adminCall(
    (api) => api.POST('/api/trainee/jobs/{id}/done', { params: { path: { id: taskId } } }),
    '/trainee',
  );
}

export async function withdrawFromMyJobsAction(taskId: string) {
  if (!idSchema.safeParse(taskId).success) return notFoundResult();
  return adminCall(
    (api) => api.DELETE('/api/trainee/jobs/{id}/application', { params: { path: { id: taskId } } }),
    '/trainee',
  );
}

/** T3 Completed: the employer's direct payment arrived (FR-HIR-04). */
export async function confirmPaymentAction(taskId: string) {
  if (!idSchema.safeParse(taskId).success) return notFoundResult();
  return adminCall(
    (api) =>
      api.POST('/api/trainee/jobs/{id}/payment-received', { params: { path: { id: taskId } } }),
    '/trainee',
  );
}
