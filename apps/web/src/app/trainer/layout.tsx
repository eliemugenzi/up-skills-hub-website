import { Role } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { type ReactNode } from 'react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { ToastProvider } from '@/components/ui/toast';
import { requireRole } from '@/lib/auth/session';

/** SRD 5.2: the trainer's area. Trainers sign in at the staff login and see only their people. */
export default async function TrainerLayout({ children }: { children: ReactNode }) {
  const [user, t] = await Promise.all([requireRole(Role.TRAINER), getTranslations('Common')]);
  return (
    <DashboardShell user={user}>
      <ToastProvider closeLabel={t('close')}>{children}</ToastProvider>
    </DashboardShell>
  );
}
