import 'server-only';
import { type CertificateVerification } from '@up-skills-hub/shared';
import { serverApi } from '@/lib/api/server';

export type VerifyOutcome =
  { kind: 'ok'; data: CertificateVerification } | { kind: 'tooMany' } | { kind: 'failed' };

/** S7 lookup (FR-CRT-39..42). The API rate-limits per visitor; that is shown, not thrown. */
export async function verifyCertificate(number: string): Promise<VerifyOutcome> {
  const { data, response } = await (
    await serverApi()
  ).GET('/api/verify/{number}', {
    params: { path: { number } },
  });
  if (data) return { kind: 'ok', data };
  return response.status === 429 ? { kind: 'tooMany' } : { kind: 'failed' };
}
