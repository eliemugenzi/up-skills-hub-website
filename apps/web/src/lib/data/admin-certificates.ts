import 'server-only';
import { type CertificateListQuery, type CertificateListResponse } from '@up-skills-hub/shared';
import { serverApi } from '@/lib/api/server';

/** AD15 All certificates (FR-CRT-31, FR-CRT-32): one page of the filtered list. */
export async function listCertificates(
  query: CertificateListQuery,
): Promise<CertificateListResponse> {
  const { data, error } = await (
    await serverApi()
  ).GET('/api/admin/certificates', {
    params: { query },
  });
  if (!data) throw new Error(`Could not load certificates: ${JSON.stringify(error)}`);
  return data;
}
