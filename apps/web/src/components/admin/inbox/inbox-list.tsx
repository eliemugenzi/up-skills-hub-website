import { type InboxItemSummary } from '@up-skills-hub/shared';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { submittedWhen } from '@/components/admin/registrations/registration-format';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/cn';
import { INBOX_STATUS_TONES, inboxHref, type InboxView } from './inbox-format';

/** AD10 left column: one row per message or request; the open one is highlighted. */
export async function InboxList({
  items,
  view,
  selectedId,
  serviceNames,
}: {
  items: InboxItemSummary[];
  view: InboxView;
  selectedId: string | null;
  serviceNames: Map<string, string>;
}) {
  const t = await getTranslations('AdminInbox');
  return (
    <ul
      aria-label={t('listLabel')}
      className="overflow-hidden rounded-lg border border-outline bg-surface"
    >
      {items.map((item) => {
        const selected = item.id === selectedId;
        const when = submittedWhen(item.createdAt);
        const heading =
          item.kind === 'CONTACT'
            ? (item.subject ?? t('noSubject'))
            : (serviceNames.get(item.serviceSlug ?? '') ?? item.serviceSlug ?? '');
        return (
          <li key={item.id} className="border-b border-outline last:border-b-0">
            <Link
              href={inboxHref(view, item.id)}
              scroll={false}
              aria-current={selected ? 'true' : undefined}
              className={cn(
                'flex flex-col gap-xs border-l-4 px-lg py-md transition-colors duration-120 ease-out focus-ring',
                selected
                  ? 'border-l-primary bg-primary-container/40'
                  : 'border-l-transparent hover:bg-surface-alt',
              )}
            >
              <span className="flex flex-wrap items-baseline gap-sm">
                <span
                  className={cn('text-label text-on-surface', item.status === 'NEW' && 'font-bold')}
                >
                  {item.fullName}
                  {item.organisation ? (
                    <span className="font-normal text-on-surface-variant">
                      {' '}
                      · {item.organisation}
                    </span>
                  ) : null}
                </span>
                <span className="ml-auto text-caption text-on-surface-variant">
                  {when.day === 'date' ? when.date : t(when.day, { time: when.time })}
                </span>
              </span>
              <span className="flex items-center gap-sm">
                <span className="flex-1 truncate text-body-sm font-semibold text-on-surface">
                  {heading}
                </span>
                <Badge tone={INBOX_STATUS_TONES[item.status]}>{t(`statuses.${item.status}`)}</Badge>
              </span>
              <span className="line-clamp-1 text-body-sm text-on-surface-variant">
                {item.preview}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
