import { type Message } from '@up-skills-hub/shared';
import { CheckCircle2, Download, FileText, UserCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/cn';
import { eventWhen, fileSize, messageTime } from './messages-format';

/** One line of a thread: a platform event, or a bubble with text and/or a file. */
export function MessageItem({
  message,
  viewerRole,
  otherName,
  seen,
}: {
  message: Message;
  viewerRole: 'EMPLOYER' | 'TRAINEE';
  otherName: string;
  /** Shown under the viewer's last message once the other person read it. */
  seen: boolean;
}) {
  const t = useTranslations('Messages');

  if (message.event) {
    const done = message.event === 'MARKED_DONE' || message.event === 'COMPLETED';
    const Icon = done ? CheckCircle2 : UserCheck;
    return (
      <li className="flex justify-center">
        <p
          className={cn(
            'inline-flex items-center gap-xs rounded-full px-md py-xs text-caption',
            done ? 'bg-success-container text-success' : 'bg-surface text-on-surface-variant',
          )}
        >
          <Icon className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
          {t(`eventLine.${message.event}.${viewerRole}`, {
            name: otherName,
            when: eventWhen(message.createdAt),
          })}
        </p>
      </li>
    );
  }

  const mine = message.fromMe === true;
  return (
    <li className={cn('flex flex-col gap-xs', mine ? 'items-end' : 'items-start')}>
      {message.body ? (
        <p
          className={cn(
            'max-w-prose rounded-lg px-lg py-md text-body-sm break-words whitespace-pre-wrap',
            mine
              ? 'bg-primary-container text-on-primary-container'
              : 'border border-outline bg-surface text-on-surface',
          )}
        >
          {message.body}
        </p>
      ) : null}
      {message.attachment ? (
        <a
          href={message.attachment.url}
          target="_blank"
          rel="noopener"
          className="flex max-w-full items-center gap-md rounded-lg border border-outline bg-surface px-lg py-md text-on-surface hover:bg-surface-alt focus-ring"
        >
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-primary-container text-primary">
            <FileText className="size-5" strokeWidth={1.75} aria-hidden />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-label">{message.attachment.name}</span>
            <span className="text-caption text-on-surface-variant">
              {fileSize(message.attachment.size)}
            </span>
          </span>
          <Download className="size-5 shrink-0 text-primary" strokeWidth={1.75} aria-hidden />
          <span className="sr-only">{t('download', { name: message.attachment.name })}</span>
        </a>
      ) : null}
      <p className="text-caption text-on-surface-variant tabular-nums">
        <time dateTime={message.createdAt}>{messageTime(message.createdAt)}</time>
        {seen ? <span className="text-primary"> · {t('seen')}</span> : null}
      </p>
    </li>
  );
}
