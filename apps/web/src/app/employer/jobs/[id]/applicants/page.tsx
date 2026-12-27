import {
  APPLICANT_SORTS,
  APPLICANTS_TABS,
  ApplicationStatus,
  formatDate,
  formatRwf,
  TaskStatus,
} from '@up-skills-hub/shared';
import { ArrowLeft, CheckCircle2, Users } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ApplicantDetail } from '@/components/employer/applicants/applicant-detail';
import { ApplicantListItem } from '@/components/employer/applicants/applicant-list-item';
import {
  applicantsHref,
  applicantsViewFrom,
} from '@/components/employer/applicants/applicants-format';
import { MY_JOB_STATUS_TONES } from '@/components/employer/jobs/my-jobs-format';
import { UrlSelect } from '@/components/dashboard/url-select';
import { Badge } from '@/components/ui/badge';
import { Breadcrumb } from '@/components/ui/breadcrumb';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkTabs } from '@/components/ui/link-tabs';
import { getTaskApplicants } from '@/lib/data/hiring';
import { cn } from '@/lib/cn';
import { toUrlValue } from '@/lib/url-enum';

type Params = Promise<{ id: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Applicants');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

/**
 * E3 Applicants (FR-EMP-03, FR-HIR-01): a task's applicants with their terms
 * and cover messages; shortlist, decline and hire while the task is open.
 * Tab, sort and the open applicant live in the URL; on phones the list and
 * the open applicant are shown one at a time.
 */
export default async function ApplicantsPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const { id } = await params;
  const view = applicantsViewFrom(await searchParams);
  const [t, tJobs, data] = await Promise.all([
    getTranslations('Applicants'),
    getTranslations('MyJobs'),
    getTaskApplicants(id, { tab: view.tab, sort: view.sort }),
  ]);
  if (!data) notFound();
  const { task, applicants, counts } = data;
  const selected =
    applicants.find((applicant) => applicant.id === view.selected) ?? applicants[0] ?? null;
  const openOnPhone = Boolean(view.selected && selected);
  const meta = [
    formatRwf(task.budgetRwf),
    task.deadlineOn ? t('deadline', { date: formatDate(task.deadlineOn) }) : null,
    t('applicantCount', { count: task.applicantCount }),
  ].filter(Boolean);
  const pending = applicants.filter(
    (applicant) =>
      applicant.status === ApplicationStatus.PENDING ||
      applicant.status === ApplicationStatus.SHORTLISTED ||
      applicant.status === ApplicationStatus.DECLINED,
  );

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <Breadcrumb
        label={t('breadcrumb')}
        items={[
          { label: tJobs('title'), href: '/employer/jobs' },
          { label: task.title, href: `/jobs/${task.id}` },
          { label: t('title') },
        ]}
      />
      <div className="flex flex-col gap-sm lg:flex-row lg:items-end lg:justify-between">
        <h1 className="flex flex-wrap items-center gap-md text-h2-mobile text-on-surface lg:text-h1">
          {task.title}
          <Badge tone={MY_JOB_STATUS_TONES[task.status]}>{tJobs(`statuses.${task.status}`)}</Badge>
        </h1>
        <p className="text-body-sm text-on-surface-variant tabular-nums">{meta.join(' · ')}</p>
      </div>

      {task.hired ? (
        <div className="flex items-start gap-md rounded-lg border border-outline bg-success-container p-lg text-body-md text-on-surface">
          <CheckCircle2
            className="mt-xs size-5 shrink-0 text-success"
            strokeWidth={1.75}
            aria-hidden
          />
          <div className="flex flex-col gap-xs">
            <p className="font-semibold">
              {t('hiredBanner.title', {
                name: task.hired.fullName,
                budget: formatRwf(task.hired.agreedBudgetRwf),
                due: formatDate(task.hired.dueOn),
              })}
            </p>
            <p className="text-body-sm">
              {task.hired.doneMarkedAt
                ? t('hiredBanner.done', {
                    name: task.hired.fullName,
                    date: formatDate(task.hired.doneMarkedAt),
                  })
                : t('hiredBanner.text')}
            </p>
            {task.status === TaskStatus.IN_PROGRESS || task.status === TaskStatus.COMPLETED ? (
              <ButtonLink
                href={`/employer/jobs/${task.id}/complete`}
                size="compact"
                className="mt-xs self-start"
              >
                {task.status === TaskStatus.IN_PROGRESS
                  ? t('hiredBanner.complete')
                  : t('hiredBanner.completed')}
              </ButtonLink>
            ) : null}
          </div>
        </div>
      ) : null}

      {task.applicantCount === 0 ? (
        <EmptyState
          icon={<Users strokeWidth={1.75} aria-hidden />}
          title={t('empty.none.title')}
          description={t('empty.none.text')}
        />
      ) : (
        <>
          <div className="flex flex-col gap-md sm:flex-row sm:items-center sm:justify-between">
            <LinkTabs
              label={t('tabsLabel')}
              items={APPLICANTS_TABS.map((tab) => ({
                label: t(`tabs.${tab}`),
                count: counts[tab],
                href: applicantsHref(task.id, { ...view, tab, selected: null }),
                active: view.tab === tab,
              }))}
            />
            <div className="flex items-center gap-sm">
              <span aria-hidden className="text-body-sm text-on-surface-variant">
                {t('sortBy')}
              </span>
              <UrlSelect
                id="applicants-sort"
                name="sort"
                label={t('sortBy')}
                className="w-48"
                options={APPLICANT_SORTS.map((sort) => ({
                  value: sort === 'RATING' ? '' : toUrlValue(sort),
                  label: t(`sorts.${sort}`),
                }))}
              />
            </div>
          </div>

          {applicants.length === 0 ? (
            <EmptyState
              icon={<Users strokeWidth={1.75} aria-hidden />}
              title={t('empty.tab.title')}
              description={t(`empty.tab.${view.tab}`)}
            />
          ) : (
            <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-lg lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
              <ul
                aria-label={t('listLabel')}
                className={cn('flex-col gap-md', openOnPhone ? 'hidden lg:flex' : 'flex')}
              >
                {applicants.map((applicant) => (
                  <li key={applicant.id}>
                    <ApplicantListItem
                      applicant={applicant}
                      href={applicantsHref(task.id, { ...view, selected: applicant.id })}
                      selected={selected?.id === applicant.id}
                      budgetRwf={task.budgetRwf}
                      canReview={task.canHire}
                    />
                  </li>
                ))}
              </ul>
              {selected ? (
                <div
                  className={cn(
                    'flex-col gap-md lg:sticky lg:top-lg',
                    openOnPhone ? 'flex' : 'hidden lg:flex',
                  )}
                >
                  <Link
                    href={applicantsHref(task.id, { ...view, selected: null })}
                    scroll={false}
                    className="inline-flex min-h-11 items-center gap-xs self-start rounded-md text-label text-primary focus-ring lg:hidden"
                  >
                    <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
                    {t('backToList')}
                  </Link>
                  <ApplicantDetail
                    applicant={selected}
                    taskTitle={task.title}
                    budgetRwf={task.budgetRwf}
                    canHire={task.canHire}
                    otherApplicants={Math.max(0, pending.length - 1)}
                  />
                </div>
              ) : null}
            </div>
          )}
        </>
      )}
    </div>
  );
}
