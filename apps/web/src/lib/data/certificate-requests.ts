import 'server-only';
import {
  type CertificateRequest,
  type CertificateRequestQueueItem,
  type MyCertificateRequestsResponse,
  type TrainerQueueResponse,
} from '@up-skills-hub/shared';
import { serverApi } from '@/lib/api/server';

type Found<T> = { data?: T; response: Response; error?: unknown };

/** The body, null for a request that isn't found (or isn't yours), and an error otherwise. */
function orNull<T>({ data, response, error }: Found<T>, what: string): T | null {
  if (data) return data;
  if (response.status === 404 || response.status === 400) return null;
  throw new Error(`Could not load ${what}: ${JSON.stringify(error)}`);
}

/* ---------------------------------------------------- trainee or intern */

/** T8 Requests tab and T9 (FR-CRT-08, FR-CRT-25): their requests and what they can request. */
export async function listMyRequests(): Promise<MyCertificateRequestsResponse> {
  const { data, error } = await (await serverApi()).GET('/api/trainee/certificate-requests');
  if (!data) throw new Error(`Could not load certificate requests: ${JSON.stringify(error)}`);
  return data;
}

export async function getMyRequest(id: string): Promise<CertificateRequest | null> {
  const result = await (
    await serverApi()
  ).GET('/api/trainee/certificate-requests/{id}', { params: { path: { id } } });
  return orNull(result, 'the certificate request')?.request ?? null;
}

/* ------------------------------------------------------------ trainer */

/** TR1 (FR-CRT-11, FR-CRT-17). */
export async function trainerQueue(): Promise<TrainerQueueResponse> {
  const { data, error } = await (await serverApi()).GET('/api/trainer/requests');
  if (!data) throw new Error(`Could not load the review queue: ${JSON.stringify(error)}`);
  return data;
}

/** Sidebar count; 0 rather than breaking the layout when it fails. */
export async function trainerQueueCount(): Promise<number> {
  const { data } = await (await serverApi()).GET('/api/trainer/requests/count');
  return data?.count ?? 0;
}

/** FR-CRT-46 Reviewed. */
export async function trainerReviewed(): Promise<CertificateRequestQueueItem[]> {
  const { data, error } = await (await serverApi()).GET('/api/trainer/requests/reviewed');
  if (!data) throw new Error(`Could not load reviewed requests: ${JSON.stringify(error)}`);
  return data.requests;
}

export async function trainerRequest(id: string): Promise<CertificateRequest | null> {
  const result = await (
    await serverApi()
  ).GET('/api/trainer/requests/{id}', { params: { path: { id } } });
  return orNull(result, 'the certificate request')?.request ?? null;
}

/* -------------------------------------------------------------- admin */

/** AD15 Approval queue (FR-CRT-13, FR-CRT-15). */
export async function adminRequestQueue(): Promise<CertificateRequestQueueItem[]> {
  const { data, error } = await (await serverApi()).GET('/api/admin/certificate-requests');
  if (!data) throw new Error(`Could not load the approval queue: ${JSON.stringify(error)}`);
  return data.requests;
}

export async function adminRequestCount(): Promise<number> {
  const { data } = await (await serverApi()).GET('/api/admin/certificate-requests/count');
  return data?.count ?? 0;
}

export async function adminRequest(id: string): Promise<CertificateRequest | null> {
  const result = await (
    await serverApi()
  ).GET('/api/admin/certificate-requests/{id}', { params: { path: { id } } });
  return orNull(result, 'the certificate request')?.request ?? null;
}
