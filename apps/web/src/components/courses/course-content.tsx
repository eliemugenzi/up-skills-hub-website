import { type Course } from '@up-skills-hub/shared';
import { Briefcase, CircleCheck, Lightbulb } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { type ReactNode } from 'react';
import { Accordion } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { IconCircle } from '@/components/ui/icon-circle';

function Block({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-lg">
      <h2 id={id} className="text-h3 text-on-surface">
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * P3 left column (DESIGN.md §8 Program details, FR-CRD-02): overview, what
 * you will learn (after the levels or exams of a language program), jobs you can do, main tools used at work, how you can start
 * your own business, then schedule, requirements and FAQ. Sections with no
 * content from the Admin are left out. `afterRequirements` holds the
 * mobile-only outline button.
 */
export async function CourseContent({
  course,
  afterRequirements,
}: {
  course: Course;
  afterRequirements?: ReactNode;
}) {
  const [t, common] = await Promise.all([
    getTranslations('CourseDetails'),
    getTranslations('Common'),
  ]);

  return (
    <div className="flex min-w-0 flex-col gap-3xl">
      <Block id="course-overview" title={t('overview')}>
        <p className="max-w-prose text-body-md whitespace-pre-line text-on-surface-variant">
          {course.overview}
        </p>
      </Block>

      {course.options ? (
        <Block id="course-options" title={t(`options.${course.options.kind}.title`)}>
          <p className="text-body-md text-on-surface-variant">
            {t(`options.${course.options.kind}.text`)}
          </p>
          <ul className="flex flex-wrap gap-sm">
            {course.options.items.map((item) => (
              <li key={item.slug}>
                <Badge tone="skill">{item.label}</Badge>
              </li>
            ))}
          </ul>
        </Block>
      ) : null}

      {course.skillsLearned.length ? (
        <Block id="course-skills" title={t('skills')}>
          <ul className="grid grid-cols-1 gap-md sm:grid-cols-2">
            {course.skillsLearned.map((skill) => (
              <li
                key={skill}
                className="flex items-center gap-md rounded-lg border border-outline bg-surface-alt p-lg text-label text-on-surface"
              >
                <CircleCheck
                  className="size-5 shrink-0 text-primary"
                  strokeWidth={1.75}
                  aria-hidden
                />
                {skill}
              </li>
            ))}
          </ul>
        </Block>
      ) : null}

      {course.jobs.length ? (
        <Block id="course-jobs" title={t('jobs')}>
          <ul className="flex flex-col gap-md">
            {course.jobs.map((job) => (
              <li key={job} className="flex items-center gap-md text-body-md text-on-surface">
                <IconCircle className="size-8 [&_svg]:size-4">
                  <Briefcase strokeWidth={1.75} aria-hidden />
                </IconCircle>
                {job}
              </li>
            ))}
          </ul>
        </Block>
      ) : null}

      {course.tools.length ? (
        <Block id="course-tools" title={t('tools')}>
          <ul className="flex flex-wrap gap-sm">
            {course.tools.map((tool) => (
              <li key={tool}>
                <Badge tone="skill">{tool}</Badge>
              </li>
            ))}
          </ul>
        </Block>
      ) : null}

      {course.businessIdeas.length ? (
        <Block id="course-business" title={t('business')}>
          <ul className="flex flex-col gap-md rounded-lg bg-secondary-container p-xl">
            {course.businessIdeas.map((idea) => (
              <li
                key={idea}
                className="flex items-start gap-md text-body-md text-on-secondary-container"
              >
                <Lightbulb className="mt-0.5 size-5 shrink-0" strokeWidth={1.75} aria-hidden />
                {idea}
              </li>
            ))}
          </ul>
        </Block>
      ) : null}

      {course.schedule.length ? (
        <Block id="course-schedule" title={t('schedule.title')}>
          {/* Stacked cards on small screens, a table from 640px (DESIGN.md §6 Tables). */}
          <ul className="flex flex-col gap-md sm:hidden">
            {course.schedule.map((entry) => (
              <li
                key={entry.mode}
                className="flex flex-col gap-sm rounded-lg border border-outline bg-surface p-lg"
              >
                <Badge tone="skill" className="self-start">
                  {common(`modes.${entry.mode}`)}
                </Badge>
                <dl className="grid grid-cols-[auto_1fr] gap-x-lg gap-y-xs text-body-sm">
                  <dt className="text-on-surface-variant">{t('schedule.days')}</dt>
                  <dd className="text-on-surface">{entry.days}</dd>
                  <dt className="text-on-surface-variant">{t('schedule.time')}</dt>
                  <dd className="text-on-surface tabular-nums">{entry.time}</dd>
                  {entry.location ? (
                    <>
                      <dt className="text-on-surface-variant">{t('schedule.location')}</dt>
                      <dd className="text-on-surface">{entry.location}</dd>
                    </>
                  ) : null}
                </dl>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-hidden rounded-lg border border-outline bg-surface sm:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-outline bg-surface-alt">
                  {(['mode', 'days', 'time', 'location'] as const).map((column) => (
                    <th
                      key={column}
                      scope="col"
                      className="px-xl py-md text-caption text-on-surface-variant uppercase"
                    >
                      {t(`schedule.${column}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {course.schedule.map((entry) => (
                  <tr
                    key={entry.mode}
                    className="h-14 border-b border-outline transition-colors duration-120 ease-out last:border-b-0 hover:bg-surface-alt"
                  >
                    <th scope="row" className="px-xl py-md font-normal">
                      <Badge tone="skill">{common(`modes.${entry.mode}`)}</Badge>
                    </th>
                    <td className="px-xl py-md text-body-sm text-on-surface">{entry.days}</td>
                    <td className="px-xl py-md text-body-sm text-on-surface tabular-nums">
                      {entry.time}
                    </td>
                    <td className="px-xl py-md text-body-sm text-on-surface-variant">
                      {entry.location ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Block>
      ) : null}

      {course.requirements.length ? (
        <Block id="course-requirements" title={t('requirements')}>
          <ul className="flex flex-col gap-md">
            {course.requirements.map((requirement) => (
              <li
                key={requirement}
                className="flex items-center gap-md text-body-md text-on-surface"
              >
                <IconCircle className="size-8 [&_svg]:size-4">
                  <CircleCheck strokeWidth={1.75} aria-hidden />
                </IconCircle>
                {requirement}
              </li>
            ))}
          </ul>
        </Block>
      ) : null}

      {afterRequirements}

      {course.faqs.length ? (
        <Block id="course-faq" title={t('faq')}>
          <Accordion
            items={course.faqs.map((faq, index) => ({
              id: `faq-${index}`,
              title: faq.question,
              content: <p>{faq.answer}</p>,
            }))}
            defaultOpen={['faq-0']}
          />
        </Block>
      ) : null}
    </div>
  );
}
