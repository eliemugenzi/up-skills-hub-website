'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useToast } from '@/components/ui/toast';
import { useMessageEvents } from './messages-live';

/**
 * A toast for a new message that arrives while the reader is somewhere else
 * in the dashboard, or in another conversation (FR-HIR-02).
 */
export function MessageToasts({ messagesPath }: { messagesPath: string }) {
  const t = useTranslations('Messages');
  const toast = useToast();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  useMessageEvents({
    onMessage: ({ taskId, message }) => {
      if (message.fromMe !== false || !message.senderName) return;
      const onMessages = pathname === messagesPath;
      const openTask = searchParams.get('task');
      // On the Messages page the list shows it; only toast for another thread.
      if (onMessages && (!openTask || openTask === taskId)) return;
      toast(t('newMessageToast', { name: message.senderName }), 'info');
    },
  });
  return null;
}
