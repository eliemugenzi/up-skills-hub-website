import 'server-only';
import {
  type EmployerDetail,
  type EmployerListQuery,
  type EmployerListResponse,
} from '@up-skills-hub/shared';
import { serverApi } from '@/lib/api/server';

/**
 * AD3 Employer approvals (FR-ADM-02), read from the API with the signed-in
 * admin's cookies. The API checks the role on every call.
 */
export async function listEmployers(query: EmployerListQuery): Promise<EmployerListResponse> {
  const { data, error } = await (
    await serverApi()
  ).GET('/api/admin/employers', { params: { query } });
  if (!data) throw new Error(`Could not load employers: ${JSON.stringify(error)}`);
  return data;
}

/** One employer, or null when there is none with that id. */
export async function getEmployer(id: string): Promise<EmployerDetail | null> {
  const { data, error, response } = await (
    await serverApi()
  ).GET('/api/admin/employers/{id}', { params: { path: { id } } });
  if (response.status === 404 || response.status === 400) return null;
  if (!data) throw new Error(`Could not load the employer: ${JSON.stringify(error)}`);
  return data.employer;
}

/** The sidebar's count of requests waiting (0 when the API cannot be reached). */
export async function getPendingEmployerCount(): Promise<number> {
  try {
    const { data } = await (
      await serverApi()
    ).GET('/api/admin/employers', { params: { query: { status: 'PENDING' } } });
    return data?.counts.PENDING ?? 0;
  } catch {
    return 0;
  }
}
