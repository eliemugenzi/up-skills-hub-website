import 'server-only';
import { type Trainer, type TrainerSubjectView } from '@up-skills-hub/shared';
import { serverApi } from '@/lib/api/server';

/** AD11 Staff and AD2 (SRD 5.2): every trainer, active first, with what they teach. */
export async function listTrainers(): Promise<Trainer[]> {
  const { data, error } = await (await serverApi()).GET('/api/admin/trainers');
  if (!data) throw new Error(`Could not load trainers: ${JSON.stringify(error)}`);
  return data.trainers;
}

/** The programs and internship areas a trainer can be given (the invite dialog). */
export async function listTrainerSubjects(): Promise<TrainerSubjectView[]> {
  const { data, error } = await (await serverApi()).GET('/api/admin/trainers/subjects');
  if (!data) throw new Error(`Could not load programs: ${JSON.stringify(error)}`);
  return data.subjects;
}
