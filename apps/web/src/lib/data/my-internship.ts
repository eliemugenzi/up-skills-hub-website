import 'server-only';
import { type MyInternship } from '@up-skills-hub/shared';
import { serverApi } from '@/lib/api/server';

/** I2 My internship (FR-INT-01): the signed-in intern's internship, or null. */
export async function getMyInternship(): Promise<MyInternship | null> {
  const { data, error } = await (await serverApi()).GET('/api/trainee/internship');
  if (!data) throw new Error(`Could not load your internship: ${JSON.stringify(error)}`);
  return data.internship as MyInternship | null;
}
