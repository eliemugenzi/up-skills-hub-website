'use client';

import { type InboxStatus } from '@up-skills-hub/shared';
import { CheckCircle2, Clock, RotateCcw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { setInboxStatusAction } from '@/app/admin/inbox/actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { INBOX_STATUS_TONES } from './inbox-format';

type Move = { to: InboxStatus; label: 'markInProgress' | 'close' | 'reopen' };

/** What can be done from each status: actions, worded as verbs, never tabs. */
const MOVES: Record<InboxStatus, Move[]> = {
  NEW: [
    { to: 'IN_PROGRESS', label: 'markInProgress' },
    { to: 'CLOSED', label: 'close' },
  ],
  IN_PROGRESS: [{ to: 'CLOSED', label: 'close' }],
  CLOSED: [{ to: 'IN_PROGRESS', label: 'reopen' }],
};

const ICONS = { markInProgress: Clock, close: CheckCircle2, reopen: RotateCcw };

/**
 * AD10: the item's current status as a badge, with buttons for the next
 * steps. The page refreshes after a change, so the badge comes from the API.
 */
export function InboxStatusControl({ id, status }: { id: string; status: InboxStatus }) {
  const t = useTranslations('AdminInbox');
  const notify = useToast();
  const [pending, startTransition] = useTransition();

  const move = (to: InboxStatus) =>
    startTransition(async () => {
      const result = await setInboxStatusAction(id, { status: to });
      if (result.ok) notify(t('detail.statusChanged', { status: t(`statuses.${to}`) }), 'success');
      else notify(result.message, 'error');
    });

  return (
    <div className="flex flex-wrap items-center gap-md">
      <p className="flex items-center gap-sm text-body-sm text-on-surface-variant">
        {t('detail.statusLabel')}
        <Badge tone={INBOX_STATUS_TONES[status]}>{t(`statuses.${status}`)}</Badge>
      </p>
      <div className="flex flex-wrap gap-sm">
        {MOVES[status].map(({ to, label }) => {
          const Icon = ICONS[label];
          return (
            <Button
              key={label}
              type="button"
              variant="ghost"
              size="compact"
              disabled={pending}
              onClick={() => move(to)}
            >
              <Icon className="size-5" strokeWidth={1.75} aria-hidden />
              {t(`detail.moves.${label}`)}
            </Button>
          );
        })}
      </div>
    </div>
  );
}
