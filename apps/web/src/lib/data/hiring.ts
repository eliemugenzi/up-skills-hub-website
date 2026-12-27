import 'server-only';
import {
  type ApplicantsQuery,
  type ApplicantTask,
  type TaskApplicantsResponse,
  type TraineeJobsTab,
  type TraineeJobsResponse,
} from '@up-skills-hub/shared';
import { serverApi } from '@/lib/api/server';

/** E3 Applicants (FR-EMP-03): null when the task isn't this employer's or isn't live yet. */
export async function getTaskApplicants(
  taskId: string,
  query: ApplicantsQuery,
): Promise<TaskApplicantsResponse | null> {
  const { data, error, response } = await (
    await serverApi()
  ).GET('/api/employer/tasks/{id}/applicants', { params: { path: { id: taskId }, query } });
  if (response.status === 404 || response.status === 400) return null;
  if (!data) throw new Error(`Could not load applicants: ${JSON.stringify(error)}`);
  // The generated client types `counts` as a loose record; the API returns every tab.
  return data as TaskApplicantsResponse;
}

/** The employer's live tasks and their applicants (sidebar "Applicants"). */
export async function listApplicantTasks(): Promise<ApplicantTask[]> {
  const { data, error } = await (await serverApi()).GET('/api/employer/applicant-tasks');
  if (!data) throw new Error(`Could not load applicant tasks: ${JSON.stringify(error)}`);
  return data.tasks;
}

/** The employer sidebar's badge; 0 when it can't be read (the page itself still loads). */
export async function getEmployerNavCounts(): Promise<{ newApplicants: number }> {
  try {
    const { data } = await (await serverApi()).GET('/api/employer/nav-counts');
    return data ?? { newApplicants: 0 };
  } catch {
    return { newApplicants: 0 };
  }
}

/** T3 My jobs (FR-TRN-04, FR-TRN-05) for the signed-in trainee or intern. */
export async function listTraineeJobs(query: {
  tab?: TraineeJobsTab;
  page?: number;
}): Promise<TraineeJobsResponse> {
  const { data, error } = await (await serverApi()).GET('/api/trainee/jobs', { params: { query } });
  if (!data) throw new Error(`Could not load your jobs: ${JSON.stringify(error)}`);
  return data as TraineeJobsResponse;
}
