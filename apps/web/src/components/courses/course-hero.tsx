import { type Course } from '@up-skills-hub/shared';
import { Clock, GraduationCap, Monitor, Sparkles } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Badge } from '@/components/ui/badge';
import { Breadcrumb } from '@/components/ui/breadcrumb';
import { Container } from '@/components/ui/section';

/** P3 hero band: breadcrumb, category, name, one-line promise and key facts. */
export async function CourseHero({ course }: { course: Course }) {
  const [t, common, card] = await Promise.all([
    getTranslations('CourseDetails'),
    getTranslations('Common'),
    getTranslations('CourseCard'),
  ]);
  const modes =
    course.modes.length > 1 ? t('allModes') : common(`modes.${course.modes[0] ?? 'online'}`);
  const facts = [
    { icon: Clock, label: t('facts.duration'), value: course.duration },
    { icon: Monitor, label: t('facts.modes'), value: modes },
    { icon: GraduationCap, label: t('facts.level'), value: course.level },
  ];

  return (
    <section className="border-b border-outline bg-surface-alt py-4xl">
      <Container className="flex flex-col gap-lg">
        <Breadcrumb
          label={common('breadcrumb')}
          items={[{ label: t('breadcrumbCourses'), href: '/courses' }, { label: course.name }]}
        />
        <div className="flex max-w-form-wide flex-col gap-sm">
          <p className="text-overline text-primary uppercase">
            {card(`categories.${course.category}`)}
          </p>
          <h1 className="text-h1-mobile text-balance text-on-surface lg:text-h1">{course.name}</h1>
          <p className="text-body-lg text-pretty text-on-surface-variant">
            {course.shortDescription}
          </p>
        </div>
        <ul className="flex flex-wrap items-center gap-x-xl gap-y-md pt-sm">
          {facts.map(({ icon: Icon, label, value }) => (
            <li key={label} className="inline-flex items-center gap-sm text-label text-on-surface">
              <Icon className="size-5 text-primary" strokeWidth={1.75} aria-hidden />
              <span className="sr-only">{label}: </span>
              {value}
            </li>
          ))}
          {course.startAnytime ? (
            <li>
              <Badge tone="highlight" className="gap-xs">
                <Sparkles className="size-3.5" strokeWidth={1.75} aria-hidden />
                {common('startAnytime')}
              </Badge>
            </li>
          ) : null}
        </ul>
      </Container>
    </section>
  );
}
