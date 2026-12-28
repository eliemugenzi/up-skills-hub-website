import { Role } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { type ReactNode } from 'react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { ToastProvider } from '@/components/ui/toast';
import { requireRole } from '@/lib/auth/session';
import { trainerQueueCount } from '@/lib/data/certificate-requests';

/** SRD 5.2: the trainer's area. Trainers sign in at the staff login and see only their people. */
export default async function TrainerLayout({ children }: { children: ReactNode }) {
  const [user, t, reviewQueue] = await Promise.all([
    requireRole(Role.TRAINER),
    getTranslations('Common'),
    trainerQueueCount(),
  ]);
  return (
    <DashboardShell user={user} counts={{ reviewQueue }}>
      <ToastProvider closeLabel={t('close')}>{children}</ToastProvider>
    </DashboardShell>
  );
}
