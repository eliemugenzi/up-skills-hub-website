import 'server-only';
import {
  type ApplicantCard,
  type JobDetail,
  type JobListQuery,
  type JobListResponse,
} from '@up-skills-hub/shared';
import { cache } from 'react';
import { serverApi } from '@/lib/api/server';

/**
 * M3 Browse Jobs: open tasks, filtered and paged by the API. Not cached: a
 * task closes as soon as its deadline passes or the employer cancels it.
 */
export async function listJobs(query: JobListQuery): Promise<JobListResponse> {
  const { data, error } = await (
    await serverApi()
  ).GET('/api/jobs', { params: { query: query as never } });
  if (!data) throw new Error(`Could not load the jobs: ${JSON.stringify(error)}`);
  return data;
}

/**
 * M4: one task as the signed-in user sees it (their application, the
 * attachments), or null when it isn't there or isn't theirs to see. Sends
 * the user's cookies, so the API knows who is asking. Cached per request, so
 * the page and its metadata share one call.
 */
export const getJob = cache(async (id: string): Promise<JobDetail | null> => {
  const { data, response } = await (
    await serverApi()
  ).GET('/api/jobs/{id}', { params: { path: { id } } });
  if (response.status === 404 || response.status === 400) return null;
  if (!data) throw new Error(`Could not load the task (${response.status})`);
  return data.job;
});

/** The apply drawer's preview of the trainee's card, or null if it can't load. */
export async function getApplicantCard(): Promise<ApplicantCard | null> {
  try {
    const { data } = await (await serverApi()).GET('/api/trainee/applicant-card');
    return data?.card ?? null;
  } catch {
    return null;
  }
}
