import 'server-only';
import { type TrainerMe, type TrainerPerson } from '@up-skills-hub/shared';
import { serverApi } from '@/lib/api/server';

/** TR2 (FR-TRA-09): the people assigned to the signed-in trainer. */
export async function listMyPeople(): Promise<TrainerPerson[]> {
  const { data, error } = await (await serverApi()).GET('/api/trainer/people');
  if (!data) throw new Error(`Could not load your trainees: ${JSON.stringify(error)}`);
  return data.people;
}

/** The signed-in trainer: name, email and what they teach. */
export async function getTrainerMe(): Promise<TrainerMe> {
  const { data, error } = await (await serverApi()).GET('/api/trainer/me');
  if (!data) throw new Error(`Could not load your account: ${JSON.stringify(error)}`);
  return data;
}
