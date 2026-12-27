import { type ThreadSummary } from '@up-skills-hub/shared';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Avatar } from '@/components/ui/avatar';
import { cn } from '@/lib/cn';
import { listTime } from './messages-format';

/** E4 / T4 left column: one row per thread, newest first, with unread dots. */
export function ThreadList({
  threads,
  selectedTaskId,
  hrefFor,
}: {
  threads: ThreadSummary[];
  selectedTaskId: string | null;
  hrefFor: (taskId: string) => string;
}) {
  const t = useTranslations('Messages');
  return (
    <ul aria-label={t('listLabel')} className="flex flex-col">
      {threads.map((thread) => {
        const selected = thread.taskId === selectedTaskId;
        const last = thread.lastMessage;
        let preview = '';
        if (last?.event) preview = t(`events.${last.event}`);
        else if (last) {
          const text = last.preview;
          preview = last.fromMe ? t('you', { text }) : text;
        }
        return (
          <li key={thread.taskId} className="border-b border-outline">
            <Link
              href={hrefFor(thread.taskId)}
              scroll={false}
              aria-current={selected ? 'true' : undefined}
              className={cn(
                'flex items-start gap-md px-lg py-md text-left focus-ring focus-visible:-outline-offset-2',
                selected ? 'bg-primary-container' : 'hover:bg-surface-alt',
              )}
            >
              <Avatar name={thread.other.name} src={thread.other.imageUrl} size="sm" unoptimized />
              <span className="flex min-w-0 flex-1 flex-col gap-xs">
                <span className="flex items-baseline gap-sm">
                  <span
                    className={cn(
                      'min-w-0 flex-1 truncate text-label',
                      selected ? 'text-primary' : 'text-on-surface',
                    )}
                  >
                    {thread.taskTitle}
                  </span>
                  {last ? (
                    <span className="shrink-0 text-caption text-on-surface-variant tabular-nums">
                      {listTime(last.createdAt)}
                    </span>
                  ) : null}
                  {thread.unread > 0 ? (
                    <span className="size-2 shrink-0 self-center rounded-full bg-primary">
                      <span className="sr-only">{t('unread', { count: thread.unread })}</span>
                    </span>
                  ) : null}
                </span>
                <span className="truncate text-caption text-on-surface-variant">
                  {thread.other.name}
                </span>
                <span
                  className={cn(
                    'truncate text-body-sm',
                    thread.unread > 0 ? 'font-semibold text-on-surface' : 'text-on-surface-variant',
                  )}
                >
                  {preview}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
