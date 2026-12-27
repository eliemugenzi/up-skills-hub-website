import { formatDate, TRAINEE_RATINGS_TABS, TraineeRatingsTab } from '@up-skills-hub/shared';
import { Briefcase, Star } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { RateEmployerDialog, type RateTarget } from '@/components/ratings/rate-employer-dialog';
import { RatingSummary } from '@/components/ratings/rating-summary';
import { ReviewCard } from '@/components/ratings/review-card';
import { Avatar } from '@/components/ui/avatar';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkTabs } from '@/components/ui/link-tabs';
import { getTraineeRatings } from '@/lib/data/completion';
import { fromUrlValue, toUrlValue } from '@/lib/url-enum';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Ratings');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

const hrefFor = (tab: TraineeRatingsTab, rate?: string) => {
  const params = new URLSearchParams();
  if (tab !== TraineeRatingsTab.RECEIVED) params.set('tab', toUrlValue(tab));
  if (rate) params.set('rate', rate);
  const query = params.toString();
  return `/trainee/ratings${query ? `?${query}` : ''}`;
};

/**
 * T5 My Ratings (FR-TRN-06, FR-HIR-05): the summary of employers' ratings,
 * then received, given (editable for 48 hours) and still to give. The rate
 * dialog opens from `?rate=<task>`.
 */
export default async function TraineeRatingsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const tab = fromUrlValue(TRAINEE_RATINGS_TABS, one(params.tab)) ?? TraineeRatingsTab.RECEIVED;
  const rate = one(params.rate);
  const [t, data] = await Promise.all([getTranslations('Ratings'), getTraineeRatings()]);

  const pending = data.toGive.find((item) => item.taskId === rate);
  const editable = data.given.find((item) => item.taskId === rate && item.rating.editable);
  const target: RateTarget | null = pending
    ? {
        taskId: pending.taskId,
        taskTitle: pending.taskTitle,
        employerName: pending.employerName,
        initial: null,
      }
    : editable
      ? {
          taskId: editable.taskId,
          taskTitle: editable.taskTitle,
          employerName: editable.name,
          initial: editable.rating,
        }
      : null;
  const urgent = data.toGive[0];
  const list =
    tab === TraineeRatingsTab.RECEIVED
      ? data.received
      : tab === TraineeRatingsTab.GIVEN
        ? data.given
        : null;

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <header className="flex flex-col gap-xs">
        <h1 className="text-h2 text-on-surface">{t('title')}</h1>
        <p className="text-body-md text-on-surface-variant">{t('subtitle')}</p>
      </header>

      {urgent ? (
        <div className="flex flex-col gap-md rounded-lg border border-warning/30 bg-warning-container p-lg sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-md">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-surface text-warning">
              <Star className="size-5" strokeWidth={1.75} aria-hidden />
            </span>
            <p className="text-label text-on-surface">
              {t('banner.text', { employer: urgent.employerName, title: urgent.taskTitle })}
              <span className="text-on-surface-variant">
                {' '}
                · {t('banner.daysLeft', { count: urgent.daysLeft })}
              </span>
            </p>
          </div>
          <ButtonLink href={hrefFor(tab, urgent.taskId)} scroll={false}>
            {t('banner.action')}
          </ButtonLink>
        </div>
      ) : null}

      <RatingSummary summary={data.summary} />

      <LinkTabs
        label={t('tabs.label')}
        items={TRAINEE_RATINGS_TABS.map((item) => ({
          label: t(`tabs.${item}`),
          href: hrefFor(item),
          active: item === tab,
          count: data.counts[item],
        }))}
      />

      {list && list.length ? (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-lg lg:grid-cols-2">
          {list.map((review) => (
            <ReviewCard
              key={`${review.taskId}-${review.rating.direction}`}
              review={review}
              editHref={
                tab === TraineeRatingsTab.GIVEN && review.rating.editable
                  ? hrefFor(tab, review.taskId)
                  : undefined
              }
            />
          ))}
        </ul>
      ) : tab === TraineeRatingsTab.TO_GIVE && data.toGive.length ? (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-lg lg:grid-cols-2">
          {data.toGive.map((item) => (
            <Card as="li" key={item.taskId} className="flex flex-col gap-md p-lg">
              <div className="flex items-center gap-md">
                <Avatar name={item.employerName} src={item.employerLogoUrl} size="sm" unoptimized />
                <div className="min-w-0">
                  <p className="truncate text-label text-on-surface">{item.employerName}</p>
                  <p className="truncate text-caption text-on-surface-variant">{item.taskTitle}</p>
                </div>
              </div>
              <p className="text-caption text-on-surface-variant">
                {t('completedOn', { date: formatDate(item.completedAt) })} ·{' '}
                {t('banner.daysLeft', { count: item.daysLeft })}
              </p>
              <ButtonLink
                href={hrefFor(tab, item.taskId)}
                variant="secondary"
                size="compact"
                scroll={false}
                className="self-start"
              >
                {t('rate')}
              </ButtonLink>
            </Card>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={<Star className="size-6" strokeWidth={1.75} aria-hidden />}
          title={t(`empty.${tab}`)}
          description={t(`empty.${tab}Text`)}
          action={
            tab === TraineeRatingsTab.TO_GIVE ? null : (
              <ButtonLink href="/jobs" variant="secondary">
                <Briefcase className="size-4" strokeWidth={1.75} aria-hidden />
                {t('empty.action')}
              </ButtonLink>
            )
          }
        />
      )}

      <RateEmployerDialog target={target} closeHref={hrefFor(tab)} />
    </div>
  );
}
