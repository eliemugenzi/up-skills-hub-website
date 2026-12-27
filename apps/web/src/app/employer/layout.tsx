import { Role } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { type ReactNode, Suspense } from 'react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { MessageToasts } from '@/components/messages/message-toasts';
import { MessagesLiveProvider } from '@/components/messages/messages-live';
import { ToastProvider } from '@/components/ui/toast';
import { requireRole } from '@/lib/auth/session';
import { getEmployerNavCounts } from '@/lib/data/hiring';
import { getUnreadMessages } from '@/lib/data/messages';

/** FR-AUTH-08: every page under /employer is for the employer role, in the dashboard frame. */
export default async function EmployerLayout({ children }: { children: ReactNode }) {
  const [user, t] = await Promise.all([requireRole(Role.EMPLOYER), getTranslations('Common')]);
  const [navCounts, unreadMessages] = await Promise.all([
    getEmployerNavCounts(),
    getUnreadMessages(),
  ]);
  const counts = { ...navCounts, unreadMessages };
  return (
    <MessagesLiveProvider initialUnread={unreadMessages}>
      <DashboardShell user={user} counts={counts}>
        <ToastProvider closeLabel={t('close')}>
          {children}
          <Suspense>
            <MessageToasts messagesPath="/employer/messages" />
          </Suspense>
        </ToastProvider>
      </DashboardShell>
    </MessagesLiveProvider>
  );
}
