import 'server-only';
import {
  type AdminInternship,
  type ProgramAnnouncement,
  adminInternshipSchema,
  type AdminProgram,
  adminProgramSchema,
  type AdminProgramSummary,
  adminProgramSummarySchema,
} from '@up-skills-hub/shared';
import { z } from 'zod';
import { serverApi } from '@/lib/api/server';

/** AD5 Programs (FR-ADM-03), read with the signed-in admin's cookies: hidden ones included. */
export async function listAdminPrograms(): Promise<AdminProgramSummary[]> {
  const { data, error } = await (await serverApi()).GET('/api/admin/programs');
  if (!data) throw new Error(`Could not load programs: ${JSON.stringify(error)}`);
  return z.array(adminProgramSummarySchema).parse(data.programs);
}

/** One training program, or null when there is none with this id. */
export async function getAdminProgram(id: string): Promise<AdminProgram | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const { data, error, response } = await (
    await serverApi()
  ).GET('/api/admin/programs/{id}', {
    params: { path: { id } },
  });
  if (response.status === 404) return null;
  if (!data) throw new Error(`Could not load the program: ${JSON.stringify(error)}`);
  return adminProgramSchema.parse(data.program);
}

export async function getAdminInternship(): Promise<AdminInternship> {
  const { data, error } = await (await serverApi()).GET('/api/admin/programs/internship');
  if (!data) throw new Error(`Could not load the internship: ${JSON.stringify(error)}`);
  return adminInternshipSchema.parse(data.internship);
}

/** T7: the program's announcements, newest first. */
export async function listProgramAnnouncements(id: string): Promise<ProgramAnnouncement[]> {
  const { data, error } = await (
    await serverApi()
  ).GET('/api/admin/programs/{id}/announcements', { params: { path: { id } } });
  if (!data) throw new Error(`Could not load announcements: ${JSON.stringify(error)}`);
  return data.announcements;
}
