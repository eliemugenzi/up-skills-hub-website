import { type AdminDisputeDetail, formatDate } from '@up-skills-hub/shared';
import { FileText, MessagesSquare } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { dayKey, eventWhen, fileSize, messageTime } from '@/components/messages/messages-format';
import { cn } from '@/lib/cn';

/**
 * AD14: the task's whole thread, read-only (FR-HIR-07: the admin sees the
 * message history). Employer lines sit left, trainee lines right, platform
 * lines in the middle, with a date between days.
 */
export async function Transcript({ dispute }: { dispute: AdminDisputeDetail }) {
  const t = await getTranslations('AdminDisputes');
  const employer = dispute.contacts.employer.name;
  const trainee = dispute.contacts.trainee.name;
  // A date divider before the first line of each day.
  const newDay = dispute.transcript.map(
    (line, index) =>
      index === 0 || dayKey(line.createdAt) !== dayKey(dispute.transcript[index - 1]!.createdAt),
  );

  return (
    <section
      aria-labelledby="transcript-title"
      className="flex flex-col overflow-hidden rounded-lg border border-outline bg-surface"
    >
      <div className="flex flex-wrap items-center justify-between gap-sm border-b border-outline px-lg py-md">
        <h2 id="transcript-title" className="flex items-center gap-sm text-h3 text-on-surface">
          <MessagesSquare className="size-5 text-primary" strokeWidth={1.75} aria-hidden />
          {t('detail.history')}
        </h2>
        <span className="rounded-full bg-surface-alt px-md py-xs text-caption text-on-surface-variant">
          {t('detail.readOnly')}
        </span>
      </div>
      {dispute.transcript.length === 0 ? (
        <p className="p-lg text-body-sm text-on-surface-variant">{t('detail.noMessages')}</p>
      ) : (
        <ol className="flex flex-col gap-md bg-surface-alt p-lg">
          {dispute.transcript.map((line, index) => {
            const divider = newDay[index] ? (
              <li className="flex justify-center">
                <span className="rounded-full border border-outline bg-surface px-md py-xs text-caption text-on-surface-variant">
                  {formatDate(line.createdAt)}
                </span>
              </li>
            ) : null;

            if (line.event) {
              const opened = line.event === 'DISPUTE_OPENED';
              return (
                <DayGroup key={line.id} divider={divider}>
                  <li className="flex flex-col items-center gap-xs">
                    <p
                      className={cn(
                        'rounded-full px-md py-xs text-center text-caption',
                        opened
                          ? 'bg-error-container text-error'
                          : 'border border-outline bg-surface text-on-surface-variant',
                      )}
                    >
                      {t(`events.${line.event}` as 'events.HIRED', {
                        name: line.author?.name ?? '',
                        employer,
                        trainee,
                      })}{' '}
                      · {eventWhen(line.createdAt)}
                    </p>
                    {line.body ? (
                      <p className="max-w-prose rounded-lg border border-outline bg-surface px-lg py-md text-body-sm whitespace-pre-wrap text-on-surface">
                        {line.body}
                      </p>
                    ) : null}
                  </li>
                </DayGroup>
              );
            }

            const right = line.author?.role === 'TRAINEE';
            return (
              <DayGroup key={line.id} divider={divider}>
                <li className={cn('flex flex-col gap-xs', right ? 'items-end' : 'items-start')}>
                  <p className="text-caption text-on-surface-variant">
                    <span className="font-semibold text-on-surface">
                      {line.author?.name ?? t('detail.platform')}
                    </span>
                    {line.author ? ` · ${t(`roles.${line.author.role}`)}` : null}
                  </p>
                  <div
                    className={cn(
                      'flex max-w-prose flex-col gap-sm rounded-lg px-lg py-md text-body-sm',
                      right
                        ? 'bg-primary-container text-on-primary-container'
                        : 'border border-outline bg-surface text-on-surface',
                    )}
                  >
                    {line.body ? (
                      <p className="break-words whitespace-pre-wrap">{line.body}</p>
                    ) : null}
                    {line.file ? (
                      <a
                        href={`/api/messages/files/${line.file.id}`}
                        target="_blank"
                        rel="noopener"
                        className="flex items-center gap-sm rounded-md border border-outline bg-surface px-md py-sm text-on-surface hover:bg-surface-alt focus-ring"
                      >
                        <FileText
                          className="size-4 shrink-0 text-primary"
                          strokeWidth={1.75}
                          aria-hidden
                        />
                        <span className="truncate">{line.file.name}</span>
                        <span className="shrink-0 text-caption text-on-surface-variant">
                          · {fileSize(line.file.sizeBytes)}
                        </span>
                      </a>
                    ) : null}
                  </div>
                  <p className="text-caption text-on-surface-variant tabular-nums">
                    <time dateTime={line.createdAt}>{messageTime(line.createdAt)}</time>
                  </p>
                </li>
              </DayGroup>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function DayGroup({ divider, children }: { divider: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      {divider}
      {children}
    </>
  );
}
