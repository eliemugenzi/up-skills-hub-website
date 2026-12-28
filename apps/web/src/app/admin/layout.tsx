import { Role } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { type ReactNode } from 'react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { ToastProvider } from '@/components/ui/toast';
import { requireRole } from '@/lib/auth/session';
import { getOpenDisputeCount } from '@/lib/data/admin-disputes';
import { getPendingEmployerCount } from '@/lib/data/admin-employers';
import { getInboxCounts } from '@/lib/data/admin-inbox';
import { getRegistrationCounts } from '@/lib/data/admin-registrations';
import { getPendingTaskCount } from '@/lib/data/admin-tasks';
import { adminRequestCount } from '@/lib/data/certificate-requests';

/**
 * FR-AUTH-08: every page under /admin is for admins, in the dashboard frame.
 * (/admin/login lives in the (auth) group, outside this layout.)
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireRole(Role.ADMIN);
  const [counts, pendingEmployers, inbox, pendingTasks, openDisputes, certificateRequests, t] =
    await Promise.all([
      getRegistrationCounts(),
      getPendingEmployerCount(),
      getInboxCounts(),
      getPendingTaskCount(),
      getOpenDisputeCount(),
      adminRequestCount(),
      getTranslations('Common'),
    ]);
  return (
    <DashboardShell
      user={user}
      counts={{
        newRegistrations: counts?.NEW ?? 0,
        pendingEmployers,
        newContactMessages: inbox?.CONTACT.NEW ?? 0,
        newServiceRequests: inbox?.SERVICE_REQUEST.NEW ?? 0,
        pendingTasks,
        openDisputes,
        certificateRequests,
      }}
    >
      <ToastProvider closeLabel={t('close')}>{children}</ToastProvider>
    </DashboardShell>
  );
}
