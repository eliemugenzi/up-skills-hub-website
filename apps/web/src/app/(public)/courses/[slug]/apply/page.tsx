import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ApplicationShell } from '@/components/applications/application-shell';
import { CourseApplicationForm } from '@/components/applications/course-application-form';
import { getCourse, listCourses } from '@/lib/data/content';
import { submitCourseApplicationAction } from './actions';

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ mode?: string | string[] }>;
};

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

/** P4 Course application (FR-CRD-05): the enrolment form for one course. */
export default async function CourseApplicationPage({ params, searchParams }: Props) {
  const [{ slug }, { mode }] = await Promise.all([params, searchParams]);
  const course = await getCourse(slug);
  if (!course) notFound();
  // "Apply Now" on the course page passes the mode the visitor was viewing.
  const initialMode = course.modes.find((m) => m === mode);

  return (
    <ApplicationShell width="form">
      <CourseApplicationForm
        course={{
          slug: course.slug,
          name: course.name,
          duration: course.duration,
          modes: course.modes,
          price: course.price,
          schedule: course.schedule,
        }}
        initialMode={initialMode}
        action={submitCourseApplicationAction}
      />
    </ApplicationShell>
  );
}
