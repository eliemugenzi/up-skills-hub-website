import { Role } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { type ReactNode, Suspense } from 'react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { MessageToasts } from '@/components/messages/message-toasts';
import { MessagesLiveProvider } from '@/components/messages/messages-live';
import { ToastProvider } from '@/components/ui/toast';
import { requireRole } from '@/lib/auth/session';
import { getUnreadMessages } from '@/lib/data/messages';

/** FR-AUTH-08: every page under /trainee is for the trainee role, in the dashboard frame. */
export default async function TraineeLayout({ children }: { children: ReactNode }) {
  const [user, t] = await Promise.all([requireRole(Role.TRAINEE), getTranslations('Common')]);
  // After requireRole, so a signed-out visitor is redirected before any API call.
  const unreadMessages = await getUnreadMessages();
  return (
    <MessagesLiveProvider initialUnread={unreadMessages}>
      <DashboardShell user={user} counts={{ unreadMessages }}>
        <ToastProvider closeLabel={t('close')}>
          {children}
          <Suspense>
            <MessageToasts messagesPath="/trainee/messages" />
          </Suspense>
        </ToastProvider>
      </DashboardShell>
    </MessagesLiveProvider>
  );
}
