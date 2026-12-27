import { Role } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { type ReactNode } from 'react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { ToastProvider } from '@/components/ui/toast';
import { requireRole } from '@/lib/auth/session';
import { getEmployerNavCounts } from '@/lib/data/hiring';

/** FR-AUTH-08: every page under /employer is for the employer role, in the dashboard frame. */
export default async function EmployerLayout({ children }: { children: ReactNode }) {
  const [user, t] = await Promise.all([requireRole(Role.EMPLOYER), getTranslations('Common')]);
  const counts = await getEmployerNavCounts();
  return (
    <DashboardShell user={user} counts={counts}>
      <ToastProvider closeLabel={t('close')}>{children}</ToastProvider>
    </DashboardShell>
  );
}
