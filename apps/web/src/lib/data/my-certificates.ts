import 'server-only';
import { type MyCertificateDetail, type MyCertificatesResponse } from '@up-skills-hub/shared';
import { serverApi } from '@/lib/api/server';

/** T8 (FR-CRT-25): the signed-in trainee's or intern's certificates. */
export async function listMyCertificates(): Promise<MyCertificatesResponse> {
  const { data, error } = await (await serverApi()).GET('/api/trainee/certificates');
  if (!data) throw new Error(`Could not load certificates: ${JSON.stringify(error)}`);
  return data;
}

/** T10 (FR-CRT-27): one of their certificates, or null when it isn't theirs. */
export async function getMyCertificate(id: string): Promise<MyCertificateDetail | null> {
  const { data, response, error } = await (
    await serverApi()
  ).GET('/api/trainee/certificates/{id}', {
    params: { path: { id } },
  });
  if (data) return data;
  if (response.status === 404 || response.status === 400) return null;
  throw new Error(`Could not load the certificate: ${JSON.stringify(error)}`);
}
