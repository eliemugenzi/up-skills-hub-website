import 'server-only';
import { type EmployerHome, type TraineeHome } from '@up-skills-hub/shared';
import { serverApi } from '@/lib/api/server';

/** AD3/AD4: the signed-in trainee's or intern's own programs and stage. */
export async function getTraineeHome(): Promise<TraineeHome> {
  const { data, error } = await (await serverApi()).GET('/api/trainee/home');
  if (!data) throw new Error(`Could not load the dashboard: ${JSON.stringify(error)}`);
  return data;
}

/** AD5: the signed-in employer's company. */
export async function getEmployerHome(): Promise<EmployerHome> {
  const { data, error } = await (await serverApi()).GET('/api/employer/home');
  if (!data) throw new Error(`Could not load the dashboard: ${JSON.stringify(error)}`);
  return data;
}
