import { Role } from '@up-skills-hub/shared';
import { type ReactNode } from 'react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { requireRole } from '@/lib/auth/session';
import { getRegistrationCounts } from '@/lib/data/admin-registrations';

/**
 * FR-AUTH-08: every page under /admin is for admins, in the dashboard frame.
 * (/admin/login lives in the (auth) group, outside this layout.)
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireRole(Role.ADMIN);
  const counts = await getRegistrationCounts();
  return (
    <DashboardShell user={user} counts={{ newRegistrations: counts?.NEW ?? 0 }}>
      {children}
    </DashboardShell>
  );
}
