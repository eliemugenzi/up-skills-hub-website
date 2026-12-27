import { formatDate, TaskStatus } from '@up-skills-hub/shared';
import { ChevronRight, Users } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { MY_JOB_STATUS_TONES } from '@/components/employer/jobs/my-jobs-format';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { listApplicantTasks } from '@/lib/data/hiring';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Applicants.index');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

/**
 * The sidebar's "Applicants" (FR-EMP-03): every live task with how many
 * applicants wait for a decision, each opening its E3 page. Not in the
 * designs as a page of its own; it reuses the E2 look.
 */
export default async function ApplicantTasksPage() {
  const [t, tJobs, tasks] = await Promise.all([
    getTranslations('Applicants.index'),
    getTranslations('MyJobs'),
    listApplicantTasks(),
  ]);
  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <div className="flex flex-col gap-sm">
        <h1 className="text-h2-mobile text-on-surface lg:text-h1">{t('title')}</h1>
        <p className="text-body-md text-on-surface-variant">{t('intro')}</p>
      </div>
      {tasks.length === 0 ? (
        <EmptyState
          icon={<Users strokeWidth={1.75} aria-hidden />}
          title={t('empty.title')}
          description={t('empty.text')}
          action={<ButtonLink href="/jobs/new">{t('empty.post')}</ButtonLink>}
        />
      ) : (
        <ul className="flex flex-col gap-md">
          {tasks.map((task) => (
            <li key={task.id}>
              <Link
                href={`/employer/jobs/${task.id}/applicants`}
                className="flex items-center gap-md rounded-lg border border-outline bg-surface p-lg hover:border-primary focus-ring"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-xs">
                  <span className="flex flex-wrap items-center gap-sm text-label font-semibold text-on-surface">
                    {task.title}
                    <Badge tone={MY_JOB_STATUS_TONES[task.status]}>
                      {tJobs(`statuses.${task.status}`)}
                    </Badge>
                  </span>
                  <span className="text-body-sm text-on-surface-variant">
                    {task.status === TaskStatus.OPEN
                      ? [
                          t('applicants', { count: task.applicantCount }),
                          task.toReview ? t('toReview', { count: task.toReview }) : null,
                          task.deadlineOn
                            ? t('closes', { date: formatDate(task.deadlineOn) })
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')
                      : t('hired', { name: task.hiredName ?? '' })}
                  </span>
                </div>
                {task.toReview ? (
                  <Badge tone="skill" className="tabular-nums">
                    {t('newBadge', { count: task.toReview })}
                  </Badge>
                ) : null}
                <ChevronRight
                  className="size-5 shrink-0 text-on-surface-variant"
                  strokeWidth={1.75}
                  aria-hidden
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
