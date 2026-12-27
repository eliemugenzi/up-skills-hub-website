import { COURSE_CATEGORIES, TALENT_PAGE_SIZE } from '@up-skills-hub/shared';
import { Users } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { MarketplaceHeader } from '@/components/talent/marketplace-header';
import { ClearTalentFilters } from '@/components/talent/clear-talent-filters';
import { TalentFilterPanel, TalentSortSelect } from '@/components/talent/talent-filter-panel';
import {
  hasTalentFilters,
  parseTalentFilters,
  type TalentSearchParams,
  toTalentQuery,
} from '@/components/talent/talent-filters';
import { TalentResultCard } from '@/components/talent/talent-result-card';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Pagination } from '@/components/ui/pagination';
import { Container } from '@/components/ui/section';
import { listTalent } from '@/lib/data/talent';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Talent.meta');
  return { title: t('title'), description: t('description') };
}

/** M1 Browse Talent (FR-TAL-01–03): public trainee and intern profiles, filtered from the URL. */
export default async function BrowseTalentPage({
  searchParams,
}: {
  searchParams: Promise<TalentSearchParams>;
}) {
  const params = await searchParams;
  const filters = parseTalentFilters(params);
  const [result, t, tCategory] = await Promise.all([
    listTalent(toTalentQuery(filters)),
    getTranslations('Talent.results'),
    getTranslations('CourseCard.categories'),
  ]);
  const categoryLabels = Object.fromEntries(
    COURSE_CATEGORIES.map((category) => [category, tCategory(category)]),
  );
  const pageCount = Math.max(1, Math.ceil(result.total / result.pageSize));
  const hrefFor = (page: number) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (key === 'page' || value === undefined) continue;
      for (const item of Array.isArray(value) ? value : [value]) query.append(key, item);
    }
    if (page > 1) query.set('page', String(page));
    const text = query.toString();
    return text ? `/talent?${text}` : '/talent';
  };
  const from = (result.page - 1) * result.pageSize + 1;
  const filtered = hasTalentFilters(filters);

  return (
    <>
      <MarketplaceHeader />
      <Container className="grid gap-xl py-2xl lg:grid-cols-[17.5rem_1fr] lg:items-start lg:py-3xl">
        <TalentFilterPanel skills={result.skillCounts} categoryLabels={categoryLabels} />
        <section aria-labelledby="talent-count" className="flex min-w-0 flex-col gap-lg">
          <div className="flex flex-col justify-between gap-md sm:flex-row sm:items-center">
            <h2 id="talent-count" className="text-label text-on-surface" aria-live="polite">
              {t('count', { count: result.total })}
            </h2>
            {result.total > 1 ? <TalentSortSelect /> : null}
          </div>
          {result.talent.length ? (
            <>
              <ul className="grid gap-lg sm:grid-cols-2 xl:grid-cols-3">
                {result.talent.map((talent) => (
                  <li key={talent.slug} className="flex">
                    <TalentResultCard talent={talent} />
                  </li>
                ))}
              </ul>
              <div className="flex flex-col items-center justify-between gap-md sm:flex-row">
                <p className="text-body-sm text-on-surface-variant">
                  {t('showing', {
                    from,
                    to: from + result.talent.length - 1,
                    total: result.total,
                    pageSize: TALENT_PAGE_SIZE,
                  })}
                </p>
                {pageCount > 1 ? (
                  <Pagination
                    page={result.page}
                    pageCount={pageCount}
                    hrefFor={hrefFor}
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
            </>
          ) : filtered ? (
            <EmptyState
              icon={<Users strokeWidth={1.75} aria-hidden />}
              title={t('emptyTitle')}
              description={t('emptyBody')}
              action={<ClearTalentFilters />}
            />
          ) : (
            <EmptyState
              icon={<Users strokeWidth={1.75} aria-hidden />}
              title={t('noneYetTitle')}
              description={t('noneYetBody')}
              action={
                <ButtonLink href="/contact" variant="secondary">
                  {t('noneYetAction')}
                </ButtonLink>
              }
            />
          )}
        </section>
      </Container>
    </>
  );
}
