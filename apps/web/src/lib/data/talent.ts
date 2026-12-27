import 'server-only';
import { type AdminSkill, type MyProfile, type Skill } from '@up-skills-hub/shared';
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
