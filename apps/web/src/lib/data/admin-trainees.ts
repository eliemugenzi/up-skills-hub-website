import 'server-only';
import {
  type AdminEnrolmentProgress,
  type AdminInternRecord,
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

/** T7 (FR-TRN-01): one training enrolment's start date, schedule, topics and fee months. */
/** I2 staff side: an intern's internship record (FR-INT-01). */
export async function getInternRecord(id: string, enrolmentId: string): Promise<AdminInternRecord> {
  const { data, error } = await (
    await serverApi()
  ).GET('/api/admin/trainees/{id}/enrolments/{enrolmentId}/internship', {
    params: { path: { id, enrolmentId } },
  });
  if (!data) throw new Error(`Could not load the internship: ${JSON.stringify(error)}`);
  return data.internship as AdminInternRecord;
}

export async function getEnrolmentProgress(
  id: string,
  enrolmentId: string,
): Promise<AdminEnrolmentProgress> {
  const { data, error } = await (
    await serverApi()
  ).GET('/api/admin/trainees/{id}/enrolments/{enrolmentId}/progress', {
    params: { path: { id, enrolmentId } },
  });
  if (!data) throw new Error(`Could not load the program progress: ${JSON.stringify(error)}`);
  return data.progress as AdminEnrolmentProgress;
}
