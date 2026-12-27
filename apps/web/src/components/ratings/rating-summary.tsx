import { type TraineeRatingsResponse } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { Card } from '@/components/ui/card';
import { Stars } from '@/components/ui/stars';

/** T5 summary: average, count, ratings per star and the most used tags. */
export async function RatingSummary({ summary }: { summary: TraineeRatingsResponse['summary'] }) {
  const t = await getTranslations('Ratings');
  if (summary.average === null) {
    return (
      <Card className="flex flex-col gap-xs p-lg">
        <h2 className="text-h4 text-on-surface">{t('summary.none')}</h2>
        <p className="text-body-sm text-on-surface-variant">{t('summary.noneText')}</p>
      </Card>
    );
  }
  const most = Math.max(1, ...summary.distribution);
  return (
    <Card
      as="div"
      aria-label={t('summary.label')}
      className="grid grid-cols-[minmax(0,1fr)] gap-xl p-lg lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:items-center"
    >
      <div className="flex flex-col gap-xs">
        <p className="flex items-baseline gap-sm">
          <span className="text-h1 text-on-surface tabular-nums">{summary.average.toFixed(1)}</span>
          <span className="text-body-sm text-on-surface-variant">{t('outOfFive')}</span>
        </p>
        <Stars value={summary.average} />
        <p className="text-body-sm text-on-surface-variant">
          {t('ratingCount', { count: summary.count })}
        </p>
      </div>
      <ul className="flex flex-col gap-xs" aria-label={t('summary.distribution')}>
        {[5, 4, 3, 2, 1].map((stars) => {
          const count = summary.distribution[stars - 1] ?? 0;
          return (
            <li
              key={stars}
              className="flex items-center gap-sm text-caption text-on-surface-variant"
            >
              <span className="sr-only">{t('summary.bar', { stars, count })}</span>
              <span aria-hidden className="w-6 tabular-nums">
                {stars}★
              </span>
              <span aria-hidden className="h-2 flex-1 overflow-hidden rounded-full bg-surface-alt">
                <span
                  className="block h-full rounded-full bg-star"
                  style={{ width: `${(count / most) * 100}%` }}
                />
              </span>
              <span aria-hidden className="w-6 text-right tabular-nums">
                {count}
              </span>
            </li>
          );
        })}
      </ul>
      {summary.topTags.length ? (
        <div className="flex flex-col gap-sm lg:border-l lg:border-outline lg:pl-xl">
          <p className="text-overline text-on-surface-variant uppercase">{t('summary.topTags')}</p>
          <ul className="flex flex-wrap gap-xs">
            {summary.topTags.map(({ tag, count }) => (
              <li
                key={tag}
                className="rounded-full bg-primary-container px-md py-xs text-caption text-on-primary-container"
              >
                {t(`tags.${tag}`)} ({count})
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Card>
  );
}
