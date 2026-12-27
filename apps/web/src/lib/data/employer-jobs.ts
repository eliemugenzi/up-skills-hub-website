import 'server-only';
import { type MyJobsResponse, type MyJobsTab } from '@up-skills-hub/shared';
import { serverApi } from '@/lib/api/server';

/** E2 My Jobs (FR-EMP-02), read with the signed-in employer's cookies. */
export async function listMyJobs(query: {
  tab?: MyJobsTab;
  q?: string;
  page?: number;
}): Promise<MyJobsResponse> {
  const { data, error } = await (
    await serverApi()
  ).GET('/api/employer/jobs', { params: { query } });
  if (!data) throw new Error(`Could not load your jobs: ${JSON.stringify(error)}`);
  // The generated client types `counts` as a loose record; the API returns every tab.
  return data as MyJobsResponse;
}
