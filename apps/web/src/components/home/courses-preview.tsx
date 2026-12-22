import { COURSE_CATEGORIES, type CourseCategory, type Program } from '@up-skills-hub/shared';
import { ArrowRight, BookOpen, Search } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { ProgramCard } from '@/components/courses/course-card';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { LinkTabs } from '@/components/ui/link-tabs';
import { toUrlValue } from '@/lib/url-enum';
import { Section, SectionHeader } from '@/components/ui/section';

/** How many program cards the home page shows (two rows of three on desktop). */
export const HOME_PROGRAM_LIMIT = 6;

/**
 * FR-HOME-03: "Programs" with underline category tabs (DESIGN.md §7 Tabs) and
 * up to six programs, plus a search box that opens the Programs page with the
 * results (a plain GET form, so it works without JavaScript). The active tab
 * lives in `?category=` so the section renders on the server and the filter
 * can be shared.
 */
export async function CoursesPreview({
  programs,
  category,
}: {
  programs: Program[];
  category: CourseCategory | null;
}) {
  const [t, categories] = await Promise.all([
    getTranslations('Home.courses'),
    getTranslations('CourseCard.categories'),
  ]);
  const shown = (
    category ? programs.filter((program) => program.category === category) : programs
  ).slice(0, HOME_PROGRAM_LIMIT);

  const tabs = [
    { label: t('allCategories'), href: '/#courses', active: category === null },
    ...COURSE_CATEGORIES.map((key) => ({
      label: categories(key),
      href: `/?category=${toUrlValue(key)}#courses`,
      active: category === key,
    })),
  ];

  return (
    <Section
      id="courses"
      aria-labelledby="courses-title"
      className="scroll-mt-20"
      containerClassName="flex flex-col gap-2xl"
    >
      <div className="flex flex-col justify-between gap-lg lg:flex-row lg:items-end">
        <SectionHeader id="courses-title" overline={t('overline')} title={t('title')} />
        <form action="/courses" role="search" className="flex w-full gap-sm lg:w-120">
          <label htmlFor="home-program-search" className="sr-only">
            {t('searchLabel')}
          </label>
          <Input
            id="home-program-search"
            type="search"
            name="q"
            placeholder={t('searchPlaceholder')}
            autoComplete="off"
            maxLength={80}
            prefix={<Search strokeWidth={1.75} aria-hidden />}
            className="flex-1"
          />
          <Button type="submit" variant="secondary">
            {t('searchSubmit')}
          </Button>
        </form>
      </div>
      <LinkTabs items={tabs} label={t('categoriesLabel')} />
      {shown.length ? (
        <ul className="grid grid-cols-1 gap-xl sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((program) => (
            <li key={program.slug}>
              <ProgramCard program={program} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={<BookOpen strokeWidth={1.75} />}
          title={category ? t('emptyCategoryTitle') : t('emptyTitle')}
          description={t('emptyText')}
        />
      )}
      <Link
        href="/courses"
        className="inline-flex items-center gap-xs self-center rounded-sm text-label text-primary hover:text-primary-hover focus-ring"
      >
        {t('viewAll', { count: programs.length })}
        <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
      </Link>
    </Section>
  );
}
