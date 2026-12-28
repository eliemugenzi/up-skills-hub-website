import { CheckCircle2, Clock, Hourglass, Inbox } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { waited } from '@/components/certificate-requests/request-format';
import { RequestQueue } from '@/components/trainer/request-queue';
import { getSubjectLabel } from '@/components/trainer/subject-label';
import { EmptyState } from '@/components/ui/empty-state';
import { trainerQueue } from '@/lib/data/certificate-requests';
import { getTrainerMe } from '@/lib/data/trainer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('TrainerRequests');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

/**
 * TR1 Review queue (FR-CRT-11, FR-CRT-17, FR-CRT-46): the trainer's home.
 * Pending Review requests of their own people, oldest first, with how long
 * each has waited; over 5 working days is highlighted.
 */
export default async function ReviewQueuePage() {
  const [t, queue, me, label] = await Promise.all([
    getTranslations('TrainerRequests'),
    trainerQueue(),
    getTrainerMe(),
    getSubjectLabel(),
  ]);
  const oldest = queue.requests[0];
  const oldestDays = oldest ? waited(oldest.statusChangedAt).days : null;
  const stats = [
    {
      key: 'waiting',
      value: String(queue.requests.length),
      Icon: Clock,
      tone: 'bg-primary-container text-on-primary-container',
    },
    {
      key: 'reviewedThisMonth',
      value: String(queue.reviewedThisMonth),
      Icon: CheckCircle2,
      tone: 'bg-success-container text-success',
    },
    {
      key: 'oldest',
      value: oldestDays === null ? t('stats.none') : t('stats.days', { count: oldestDays }),
      Icon: Hourglass,
      tone: 'bg-warning-container text-warning',
    },
  ] as const;

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <header className="flex max-w-prose flex-col gap-xs">
        <h1 className="text-h2-mobile text-on-surface lg:text-h1">{t('title')}</h1>
        <p className="text-body-md text-on-surface-variant">
          {me.subjects.length
            ? t('subjects', { subjects: me.subjects.map(label).join(', ') })
            : t('noSubjects')}
        </p>
      </header>

      <section aria-label={t('stats.label')} className="grid gap-md sm:grid-cols-3">
        {stats.map(({ key, value, Icon, tone }) => (
          <div
            key={key}
            className="flex items-center justify-between gap-md rounded-lg border border-outline bg-surface p-lg"
          >
            <div className="flex flex-col gap-xs">
              <p className="text-caption text-on-surface-variant">{t(`stats.${key}`)}</p>
              <p className="text-h3 text-on-surface tabular-nums">{value}</p>
            </div>
            <span
              className={`flex size-12 shrink-0 items-center justify-center rounded-lg ${tone}`}
            >
              <Icon className="size-6" strokeWidth={1.75} aria-hidden />
            </span>
          </div>
        ))}
      </section>

      <section
        aria-labelledby="pending-title"
        className="flex flex-col rounded-lg border border-outline bg-surface"
      >
        <div className="flex flex-wrap items-end justify-between gap-md border-b border-outline p-lg">
          <div className="flex flex-col gap-xs">
            <h2 id="pending-title" className="text-h4 text-on-surface">
              {t('pending')}
            </h2>
            <p className="text-caption text-on-surface-variant">{t('pendingHint')}</p>
          </div>
          <p className="text-caption text-on-surface-variant">
            {t('count', { count: queue.requests.length })}
          </p>
        </div>
        {queue.requests.length ? (
          <RequestQueue requests={queue.requests} label={t('pending')} mode="pending" />
        ) : (
          <EmptyState
            icon={<Inbox strokeWidth={1.75} aria-hidden />}
            title={t('emptyTitle')}
            description={t('emptyText')}
            className="border-0"
          />
        )}
      </section>
    </div>
  );
}
