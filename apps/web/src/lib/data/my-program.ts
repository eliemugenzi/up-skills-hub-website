import 'server-only';
import { type MyProgramsResponse } from '@up-skills-hub/shared';
import { serverApi } from '@/lib/api/server';

/**
 * T7 My program (FR-TRN-01): the signed-in trainee's training programs and
 * the chosen one in full. Null when the enrolment asked for isn't theirs.
 */
export async function getMyProgram(enrolment?: string): Promise<MyProgramsResponse | null> {
  const { data, error, response } = await (
    await serverApi()
  ).GET('/api/trainee/program', {
    params: { query: enrolment ? { enrolment } : {} },
  });
  if (response.status === 404 || response.status === 400) return null;
  if (!data) throw new Error(`Could not load your program: ${JSON.stringify(error)}`);
  return data as MyProgramsResponse;
}
