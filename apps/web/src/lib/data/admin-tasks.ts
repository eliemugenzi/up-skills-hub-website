import 'server-only';
import {
  type AdminTaskDetail,
  type AdminTaskListResponse,
  type TaskReviewTab,
} from '@up-skills-hub/shared';
import { serverApi } from '@/lib/api/server';

/**
 * AD4 Task approvals (FR-ADM-04), read from the API with the signed-in
 * admin's cookies. The API checks the role on every call.
 */
export async function listAdminTasks(query: {
  tab?: TaskReviewTab;
  q?: string;
  page?: number;
}): Promise<AdminTaskListResponse> {
  const { data, error } = await (await serverApi()).GET('/api/admin/tasks', { params: { query } });
  if (!data) throw new Error(`Could not load tasks: ${JSON.stringify(error)}`);
  return data;
}

/** One task, or null when there is none to review with that id. */
export async function getAdminTask(id: string): Promise<AdminTaskDetail | null> {
  const { data, error, response } = await (
    await serverApi()
  ).GET('/api/admin/tasks/{id}', { params: { path: { id } } });
  if (response.status === 404 || response.status === 400) return null;
  if (!data) throw new Error(`Could not load the task: ${JSON.stringify(error)}`);
  return data.task;
}

/** The sidebar's count of tasks waiting (0 when the API cannot be reached). */
export async function getPendingTaskCount(): Promise<number> {
  try {
    const { data } = await (
      await serverApi()
    ).GET('/api/admin/tasks', { params: { query: { tab: 'PENDING' } } });
    return data?.counts.PENDING ?? 0;
  } catch {
    return 0;
  }
}
