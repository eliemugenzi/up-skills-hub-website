import { ADMIN_REVIEWS_TABS, formatDate } from '@up-skills-hub/shared';
import { ArrowRight, Star } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { reviewsHref, reviewsViewFrom } from '@/components/admin/disputes/dispute-format';
import { DisputesHeader } from '@/components/admin/disputes/disputes-header';
import { ReviewModeration } from '@/components/admin/disputes/review-moderation';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkSegments } from '@/components/ui/link-segments';
import { Pagination } from '@/components/ui/pagination';
import { Stars } from '@/components/ui/stars';
import { getOpenDisputeCount, listAdminReviews } from '@/lib/data/admin-disputes';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('AdminDisputes');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * AD14 Reviews (FR-ADM-06, FR-HIR-05): every rating, newest first, with
 * Hide (with a reason) or Restore. Admins never change the stars.
 */
export default async function ReviewsPage({ searchParams }: { searchParams: SearchParams }) {
  const view = reviewsViewFrom(await searchParams);
  const [t, list, openDisputes] = await Promise.all([
    getTranslations('AdminDisputes'),
    listAdminReviews({ tab: view.tab, page: view.page }),
    getOpenDisputeCount(),
  ]);
  const pageCount = Math.max(1, Math.ceil(list.total / list.pageSize));

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <DisputesHeader section="reviews" openCount={openDisputes} />
      <Alert tone="info">{t('reviews.notice')}</Alert>
      <LinkSegments
        label={t('reviews.tabsLabel')}
        className="self-start"
        items={ADMIN_REVIEWS_TABS.map((tab) => ({
          label: t(`reviews.tabs.${tab}`, { count: list.counts[tab] }),
          href: reviewsHref({ tab, page: 1 }),
          active: view.tab === tab,
        }))}
      />

      {list.reviews.length === 0 ? (
        <EmptyState
          icon={<Star strokeWidth={1.75} aria-hidden />}
          title={t(`reviews.empty.${view.tab}.title`)}
          description={t(`reviews.empty.${view.tab}.text`)}
        />
      ) : (
        <ul aria-label={t('reviews.listLabel')} className="flex flex-col gap-md">
          {list.reviews.map((review) => (
            <li
              key={review.id}
              className="flex flex-col gap-md rounded-lg border border-outline bg-surface p-lg lg:flex-row lg:items-start lg:justify-between"
            >
              <div className="flex min-w-0 flex-col gap-xs">
                <p className="flex flex-wrap items-center gap-sm text-label text-on-surface">
                  <Stars value={review.stars} />
                  <span className="sr-only">{t('reviews.stars', { stars: review.stars })}</span>
                  <span className="sr-only">
                    {t('reviews.rated', { rater: review.raterName, ratee: review.rateeName })}
                  </span>
                  <span aria-hidden className="inline-flex items-center gap-xs">
                    {review.raterName}
                    <ArrowRight className="size-4" strokeWidth={1.75} />
                    {review.rateeName}
                  </span>
                  {review.hidden ? <Badge tone="error">{t('reviews.hiddenBadge')}</Badge> : null}
                </p>
                <p className="text-caption text-on-surface-variant">
                  {t('reviews.task', { title: review.task.title })} · {formatDate(review.createdAt)}
                  {review.hidden && review.hiddenReason ? (
                    <span className="text-error">
                      {' · '}
                      {t('reviews.hiddenReason', {
                        reason: t(`reviews.reasons.${review.hiddenReason}`),
                      })}
                    </span>
                  ) : null}
                </p>
                {review.comment ? (
                  <p
                    className={
                      review.hidden
                        ? 'text-body-sm break-words text-on-surface-variant'
                        : 'text-body-sm break-words text-on-surface'
                    }
                  >
                    {review.comment}
                  </p>
                ) : null}
              </div>
              <ReviewModeration
                reviewId={review.id}
                raterName={review.raterName}
                hidden={review.hidden}
              />
            </li>
          ))}
        </ul>
      )}

      {list.total > list.pageSize ? (
        <Pagination
          page={list.page}
          pageCount={pageCount}
          hrefFor={(page) => reviewsHref({ ...view, page })}
          labels={{
            nav: t('pagination.nav'),
            previous: t('pagination.previous'),
            next: t('pagination.next'),
            page: (page) => t('pagination.page', { page }),
            pageOf: (page, count) => t('pagination.pageOf', { page, count }),
          }}
        />
      ) : null}
    </div>
  );
}
