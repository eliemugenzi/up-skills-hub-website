import { Role } from '@up-skills-hub/shared';
import { type ReactNode } from 'react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { requireRole } from '@/lib/auth/session';

/** FR-AUTH-08: every page under /employer is for the employer role, in the dashboard frame. */
export default async function EmployerLayout({ children }: { children: ReactNode }) {
  const user = await requireRole(Role.EMPLOYER);
  return <DashboardShell user={user}>{children}</DashboardShell>;
}
