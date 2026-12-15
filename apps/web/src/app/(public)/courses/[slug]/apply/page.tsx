import { formatRwf } from '@up-skills-hub/shared';
import { Info } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ApplicationShell } from '@/components/applications/application-shell';
import { CourseApplicationForm } from '@/components/applications/course-application-form';
import { getCourse, getEnrolmentInfo, listCourses } from '@/lib/data/content';
import { submitCourseApplicationAction } from './actions';

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return (await listCourses()).map((course) => ({ slug: course.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const course = await getCourse(slug);
  if (!course) return {};
  const t = await getTranslations('CourseApplication.meta');
  return {
    title: t('title', { course: course.name }),
    description: t('description', { course: course.name }),
  };
}

/**
 * P4 Registration (FR-CRD-05, revised): the four-step registration form, with
 * the program from the URL already selected (FR-CRD-03).
 */
export default async function CourseApplicationPage({ params }: Props) {
  const { slug } = await params;
  const [course, courses, enrolment, t] = await Promise.all([
    getCourse(slug),
    listCourses(),
    getEnrolmentInfo(),
    getTranslations('CourseApplication'),
  ]);
  if (!course) notFound();

  const isLanguage = (c: { category: string }) => c.category === 'languages-exams';
  const programs = courses
    .filter((c) => !isLanguage(c))
    .map(({ slug, name, category, duration, monthlyFee }) => ({
      slug,
      name,
      category,
      duration,
      monthlyFee,
    }));
  const languages = courses.filter(isLanguage).map(({ slug, name }) => ({ slug, name }));

  return (
    <ApplicationShell
      width="form-wide"
      before={
        <p className="flex items-center gap-md rounded-lg border border-primary/20 bg-primary-container px-lg py-md text-label text-on-primary-container">
          <Info className="size-5 shrink-0 text-primary" strokeWidth={1.75} aria-hidden />
          {t('infoStrip', {
            area: enrolment.area,
            fee: formatRwf(enrolment.registrationFee),
          })}
        </p>
      }
    >
      <CourseApplicationForm
        programs={programs}
        languages={languages}
        initialPrograms={isLanguage(course) ? [] : [course.slug]}
        initialLanguage={isLanguage(course) ? course.slug : ''}
        enrolment={enrolment}
        action={submitCourseApplicationAction}
      />
    </ApplicationShell>
  );
}
