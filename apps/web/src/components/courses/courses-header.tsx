import { formatRwf } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { Breadcrumb } from '@/components/ui/breadcrumb';
import { Container } from '@/components/ui/section';
import { CourseSearch } from './course-search';

/** P2 page header: breadcrumb, title, intro (program count and registration fee) and search. */
export async function CoursesHeader({
  count,
  registrationFee,
}: {
  count: number;
  registrationFee: number;
}) {
  const [t, common] = await Promise.all([getTranslations('Courses'), getTranslations('Common')]);
  return (
    <section className="border-b border-outline bg-surface-alt py-4xl">
      <Container className="flex flex-col gap-xl">
        <Breadcrumb
          label={common('breadcrumb')}
          items={[{ label: t('breadcrumbHome'), href: '/' }, { label: t('breadcrumbCourses') }]}
        />
        <div className="flex flex-col justify-between gap-xl lg:flex-row lg:items-end">
          <div className="flex max-w-prose flex-col gap-sm">
            <h1 className="text-h1-mobile text-balance text-on-surface lg:text-h1">{t('title')}</h1>
            <p className="text-body-lg text-pretty text-on-surface-variant">
              {t('intro', { count, fee: formatRwf(registrationFee) })}
            </p>
          </div>
          <CourseSearch />
        </div>
      </Container>
    </section>
  );
}
