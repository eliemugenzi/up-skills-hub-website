import 'server-only';
import { type CompanyProfile } from '@up-skills-hub/shared';
import { serverApi } from '@/lib/api/server';

/** E7 Company profile (FR-EMP-07), read with the signed-in employer's cookies. */
export async function getCompanyProfile(): Promise<CompanyProfile> {
  const { data, error } = await (await serverApi()).GET('/api/employer/company');
  if (!data) throw new Error(`Could not load the company profile: ${JSON.stringify(error)}`);
  return data.profile;
}
