import 'server-only';
import {
  type TraineeDetail,
  type TraineeListQuery,
  type TraineeListResponse,
} from '@up-skills-hub/shared';
import { serverApi } from '@/lib/api/server';

/**
 * Ad2 Trainees & Interns (FR-ADM-01), read from the API with the signed-in
 * admin's cookies. The API checks the role on every call.
 */
export async function listTrainees(query: TraineeListQuery): Promise<TraineeListResponse> {
  const { data, error } = await (
    await serverApi()
  ).GET('/api/admin/trainees', { params: { query } });
  if (!data) throw new Error(`Could not load trainees: ${JSON.stringify(error)}`);
  return data;
}

/** One account, or null when there is none with that id. */
export async function getTrainee(id: string): Promise<TraineeDetail | null> {
  const { data, error, response } = await (
    await serverApi()
  ).GET('/api/admin/trainees/{id}', { params: { path: { id } } });
  if (response.status === 404 || response.status === 400) return null;
  if (!data) throw new Error(`Could not load the account: ${JSON.stringify(error)}`);
  return data.trainee;
}
