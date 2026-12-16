import { type CourseCategory, type Program } from '@up-skills-hub/shared';
import { BookOpen, Info, SearchX } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Pagination } from '@/components/ui/pagination';
import { Section } from '@/components/ui/section';
import { ProgramCard } from './course-card';
import { CourseCategoryTabs } from './course-category-tabs';
import {
  type CourseFilters,
  categoryCounts,
  coursesHref,
  filterPrograms,
  hasActiveFilters,
  paginate,
} from './course-filters';
import { CourseSortSelect } from './course-sort';

/**
 * P2 category tabs (with counts), count, sort, program grid and pagination
 * (FR-CRS-01–03): 12 programs a page. Results are filtered and paged on the
 * server from the URL, so they are shareable and work without JavaScript.
 * Page links jump back to the top of the list (`#programs`).
 */
export async function CourseCatalog({
  programs,
  filters,
  categoryNotes,
}: {
  programs: Program[];
  filters: CourseFilters;
  /** Text shown above a category's programs, e.g. language packages that are not programs. */
  categoryNotes: Partial<Record<CourseCategory, string[]>>;
}) {
  const [t, categories] = await Promise.all([
    getTranslations('Courses'),
    getTranslations('CourseCard.categories'),
  ]);
  const label = (category: CourseCategory) => categories(category);
  const results = filterPrograms(programs, filters, label);
  const counts = categoryCounts(programs, filters, label);
  const shown = paginate(results, filters.page);
  const filtered = hasActiveFilters(filters);
  const notes = filters.category ? (categoryNotes[filters.category] ?? []) : [];

  return (
    <Section
      id="programs"
      aria-label={t('resultsLabel')}
      className="scroll-mt-16"
      containerClassName="flex flex-col gap-2xl"
    >
      <div className="flex flex-col gap-lg">
        <CourseCategoryTabs counts={counts} />
        <div className="flex items-center justify-between gap-lg">
          <p role="status" className="text-label text-on-surface-variant tabular-nums">
            {shown.pageCount > 1
              ? t('range', { start: shown.start, end: shown.end, total: shown.total })
              : t('count', { count: results.length })}
          </p>
          <CourseSortSelect />
        </div>
      </div>

      {notes.length ? (
        <div className="flex items-start gap-sm rounded-lg border border-primary/20 bg-primary-container px-lg py-md text-on-primary-container">
          <Info className="mt-0.5 size-5 shrink-0 text-primary" strokeWidth={1.75} aria-hidden />
          <div className="flex flex-col gap-xs">
            <p className="text-label">{t('alsoAvailable')}</p>
            <ul className="flex flex-col gap-xs text-body-sm">
              {notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      {results.length ? (
        <>
          <ul className="grid grid-cols-1 items-stretch gap-xl sm:grid-cols-2 lg:grid-cols-3">
            {shown.items.map((program) => (
              <li key={program.slug}>
                <ProgramCard program={program} action="details" headingLevel={2} />
              </li>
            ))}
          </ul>
          <Pagination
            page={shown.page}
            pageCount={shown.pageCount}
            hrefFor={(page) => `${coursesHref(filters, page)}#programs`}
            labels={{
              nav: t('pagination.label'),
              previous: t('pagination.previous'),
              next: t('pagination.next'),
              page: (page) => t('pagination.page', { page }),
              pageOf: (page, count) => t('pagination.pageOf', { page, count }),
            }}
            className="border-t border-outline pt-xl"
          />
        </>
      ) : filtered && programs.length ? (
        <EmptyState
          icon={<SearchX strokeWidth={1.75} />}
          title={t('empty.title')}
          description={t('empty.text')}
          action={
            <ButtonLink href="/courses" variant="secondary" scroll={false}>
              {t('empty.clear')}
            </ButtonLink>
          }
        />
      ) : (
        <EmptyState
          icon={<BookOpen strokeWidth={1.75} />}
          title={t('none.title')}
          description={t('none.text')}
        />
      )}
    </Section>
  );
}
