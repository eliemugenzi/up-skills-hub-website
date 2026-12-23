import { Role } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { type ReactNode } from 'react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { ToastProvider } from '@/components/ui/toast';
import { requireRole } from '@/lib/auth/session';
import { getPendingEmployerCount } from '@/lib/data/admin-employers';
import { getRegistrationCounts } from '@/lib/data/admin-registrations';

/**
 * FR-AUTH-08: every page under /admin is for admins, in the dashboard frame.
 * (/admin/login lives in the (auth) group, outside this layout.)
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireRole(Role.ADMIN);
  const [counts, pendingEmployers, t] = await Promise.all([
    getRegistrationCounts(),
    getPendingEmployerCount(),
    getTranslations('Common'),
  ]);
  return (
    <DashboardShell user={user} counts={{ newRegistrations: counts?.NEW ?? 0, pendingEmployers }}>
      <ToastProvider closeLabel={t('close')}>{children}</ToastProvider>
    </DashboardShell>
  );
}
