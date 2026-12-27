import 'server-only';
import {
  type EmployerPaymentsQuery,
  type EmployerPaymentsResponse,
  type TaskCompletion,
  type TraineeRatingsResponse,
} from '@up-skills-hub/shared';
import { serverApi } from '@/lib/api/server';

/** E5 (FR-HIR-04): null when the task isn't this employer's or has nobody hired. */
export async function getTaskCompletion(taskId: string): Promise<TaskCompletion | null> {
  const { data, error, response } = await (
    await serverApi()
  ).GET('/api/employer/tasks/{id}/completion', { params: { path: { id: taskId } } });
  if (response.status === 404 || response.status === 400) return null;
  if (!data) throw new Error(`Could not load the task: ${JSON.stringify(error)}`);
  return data.completion as TaskCompletion;
}

/** T5 My ratings (FR-TRN-06). */
export async function getTraineeRatings(): Promise<TraineeRatingsResponse> {
  const { data, error } = await (await serverApi()).GET('/api/trainee/ratings');
  if (!data) throw new Error(`Could not load your ratings: ${JSON.stringify(error)}`);
  return data as TraineeRatingsResponse;
}

/** E6 Payments (FR-EMP-04): fees and direct payments to trainees, for a period. */
export async function getEmployerPayments(
  query: EmployerPaymentsQuery,
): Promise<EmployerPaymentsResponse> {
  const { data, error } = await (
    await serverApi()
  ).GET('/api/employer/payment-history', {
    params: { query },
  });
  if (!data) throw new Error(`Could not load your payments: ${JSON.stringify(error)}`);
  return data as EmployerPaymentsResponse;
}
