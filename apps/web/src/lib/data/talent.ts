import 'server-only';
import {
  type AdminSkill,
  type MyProfile,
  type PublicProfile,
  type Skill,
  type TalentListQuery,
  type TalentListResponse,
} from '@up-skills-hub/shared';
import { serverApi } from '@/lib/api/server';

/** T6/T2: the signed-in trainee's or intern's own profile. */
export async function getMyProfile(): Promise<MyProfile> {
  const { data, error } = await (await serverApi()).GET('/api/trainee/profile');
  if (!data) throw new Error(`Could not load the profile: ${JSON.stringify(error)}`);
  return data.profile;
}

/** The skills trainees can pick, by category then name. */
export async function getSkills(): Promise<Skill[]> {
  const { data, error } = await (await serverApi()).GET('/api/skills');
  if (!data) throw new Error(`Could not load the skills: ${JSON.stringify(error)}`);
  return data.skills;
}

/** AD9 Skills list, hidden skills included, with how many profiles use each. */
export async function getAdminSkills(): Promise<AdminSkill[]> {
  const { data, error } = await (await serverApi()).GET('/api/admin/skills');
  if (!data) throw new Error(`Could not load the skills: ${JSON.stringify(error)}`);
  return data.skills;
}

/**
 * M1 Browse Talent: public profiles, filtered and paged by the API. Not
 * cached: a trainee who hides their profile must disappear at once.
 */
export async function listTalent(query: TalentListQuery): Promise<TalentListResponse> {
  const { data, error } = await (
    await serverApi()
  ).GET('/api/talent', {
    params: { query: query as never },
  });
  if (!data) throw new Error(`Could not load the talent list: ${JSON.stringify(error)}`);
  return data;
}

/** M2: one public profile, or null when it does not exist or is not public. */
export async function getPublicProfile(slug: string): Promise<PublicProfile | null> {
  const { data, response } = await (
    await serverApi()
  ).GET('/api/talent/{slug}', {
    params: { path: { slug } },
  });
  if (response.status === 404) return null;
  if (!data) throw new Error(`Could not load the profile (${response.status})`);
  return data.profile;
}
