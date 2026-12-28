import 'server-only';
import {
  type AdminMaintenance,
  type AdminUserListResponse,
  type SecuritySettings,
} from '@up-skills-hub/shared';
import { serverApi } from '@/lib/api/server';

/**
 * AD11 Settings (FR-ADM-10), read from the API with the signed-in admin's
 * cookies. The API checks the role on every call.
 */
export async function listAdminUsers(): Promise<AdminUserListResponse['users']> {
  const { data, error } = await (await serverApi()).GET('/api/admin/users');
  if (!data) throw new Error(`Could not load admin users: ${JSON.stringify(error)}`);
  return data.users;
}

export async function getSecuritySettings(): Promise<SecuritySettings> {
  const { data, error } = await (await serverApi()).GET('/api/admin/settings/security');
  if (!data) throw new Error(`Could not load security settings: ${JSON.stringify(error)}`);
  return data;
}

/** S5: maintenance mode as AD11's Maintenance tab shows it. */
export async function getMaintenance(): Promise<AdminMaintenance> {
  const { data, error } = await (await serverApi()).GET('/api/admin/settings/maintenance');
  if (!data) throw new Error(`Could not load maintenance mode: ${JSON.stringify(error)}`);
  return data.maintenance as AdminMaintenance;
}
