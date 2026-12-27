'use server';

import { inviteTraineeSchema } from '@up-skills-hub/shared';
import { z } from 'zod';
import { adminCall, notFoundResult } from '@/lib/admin/action-call';

/*
 * M2 Hire Now (FR-PRF-03) for signed-in employers. The API checks the
 * employer role, that the task is theirs and open, and that the trainee's
 * profile is public, then emails the trainee a link to the task.
 */

const idSchema = z.uuid();

/** The employer's open tasks, marked for this trainee (read only, no refresh). */
export async function invitableTasksAction(slug: string) {
  const parsed = inviteTraineeSchema.safeParse({ slug });
  if (!parsed.success) return notFoundResult();
  return adminCall(
    (api) =>
      api.GET('/api/employer/invitable-tasks', { params: { query: { slug: parsed.data.slug } } }),
    false,
  );
}

export async function inviteTraineeAction(taskId: string, slug: string) {
  const parsed = inviteTraineeSchema.safeParse({ slug });
  if (!idSchema.safeParse(taskId).success || !parsed.success) return notFoundResult();
  return adminCall(
    (api) =>
      api.POST('/api/employer/tasks/{id}/invites', {
        params: { path: { id: taskId } },
        body: parsed.data,
      }),
    false,
  );
}
