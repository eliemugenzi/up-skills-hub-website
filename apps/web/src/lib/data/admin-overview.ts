import 'server-only';
import { type AdminOverview } from '@up-skills-hub/shared';
import { serverApi } from '@/lib/api/server';

/** AD1: the admin home's figures, read with the signed-in admin's cookies. */
export async function getAdminOverview(): Promise<AdminOverview> {
  const { data, error } = await (await serverApi()).GET('/api/admin/overview');
  if (!data) throw new Error(`Could not load the overview: ${JSON.stringify(error)}`);
  return data;
}
