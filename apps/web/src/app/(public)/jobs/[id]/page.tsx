import {
  ApplicationStatus,
  ApplyBlock,
  formatDate,
  formatRwf,
  type JobDetail,
  Role,
  TaskStatus,
} from '@up-skills-hub/shared';
import { CalendarDays, Download, FileText, Mail, Users, Wallet } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ApplicationPanel } from '@/components/jobs/application-panel';
import { ApplyDrawer } from '@/components/jobs/apply-drawer';
import { Alert } from '@/components/ui/alert';
import { EmployerRating } from '@/components/jobs/employer-rating';
import { Avatar } from '@/components/ui/avatar';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Breadcrumb } from '@/components/ui/breadcrumb';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Container } from '@/components/ui/section';
import { getSession } from '@/lib/auth/session';
import { getApplicantCard, getJob } from '@/lib/data/jobs';

type Props = { params: Promise<{ id: string }> };

/** "420 KB", "1.2 MB". */
const formatFileSize = (bytes: number) =>
  bytes >= 1_000_000
    ? `${(bytes / 1_000_000).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1000))} KB`;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const STATUS_TONES: Partial<Record<JobDetail['status'], BadgeTone>> = {
  [TaskStatus.OPEN]: 'success',
  [TaskStatus.IN_PROGRESS]: 'info',
  [TaskStatus.COMPLETED]: 'success',
  [TaskStatus.CANCELLED]: 'error',
  [TaskStatus.REJECTED]: 'error',
  [TaskStatus.DISPUTED]: 'warning',
};

async function load(id: string) {
  return UUID.test(id) ? getJob(id) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const job = await load((await params).id);
  if (!job) return {};
  const t = await getTranslations('Jobs.detail');
  return {
    title: job.title,
    description: job.deadlineOn
      ? t('metaDescription', {
          employer: job.employer.name,
          title: job.title,
          budget: formatRwf(job.budgetRwf),
          date: formatDate(job.deadlineOn),
        })
      : undefined,
  };
}

/** M4 Task details and apply (FR-JOB-03, FR-JOB-04). */
export default async function TaskDetailsPage({ params }: Props) {
  const { id } = await params;
  const job = await load(id);
  if (!job) notFound();
  const { viewer } = job;
  const applied =
    viewer.application && viewer.application.status !== ApplicationStatus.WITHDRAWN
      ? viewer.application
      : null;
  const [t, tCard, user, card] = await Promise.all([
    getTranslations('Jobs.detail'),
    getTranslations('Jobs.card'),
    getSession(),
    viewer.canApply ? getApplicantCard() : Promise.resolve(null),
  ]);
  const due = job.deadlineOn ? formatDate(job.deadlineOn) : null;
  // The employer came from My Jobs; everyone else from Browse Jobs.
  const crumb = viewer.isOwner
    ? { label: t('myJobs'), href: '/employer/jobs' }
    : { label: t('browse'), href: '/jobs' };

  return (
    <Container className="flex flex-col gap-xl py-2xl lg:py-3xl">
      <Breadcrumb label={t('breadcrumb')} items={[crumb, { label: job.title }]} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-xl lg:grid-cols-[minmax(0,1fr)_23rem] lg:items-start">
        <div className="flex min-w-0 flex-col gap-xl">
          <Card className="flex flex-col gap-lg p-lg sm:p-xl">
            <div className="flex flex-col-reverse items-start justify-between gap-md sm:flex-row">
              <h1 className="text-h2-mobile text-on-surface lg:text-h1">{job.title}</h1>
              <Badge tone={STATUS_TONES[job.status] ?? 'neutral'} className="shrink-0">
                {t(`statuses.${job.status}`)}
              </Badge>
            </div>
            <ul className="flex flex-wrap gap-x-lg gap-y-sm border-t border-outline pt-md text-body-sm text-on-surface">
              <li className="flex items-center gap-xs">
                <Wallet className="size-4 text-primary" strokeWidth={1.75} aria-hidden />
                {t('budget', { amount: formatRwf(job.budgetRwf) })}
              </li>
              <li className="flex items-center gap-xs">
                <CalendarDays className="size-4 text-primary" strokeWidth={1.75} aria-hidden />
                {!due
                  ? t('deadlineAfterApproval', { count: job.deadlineDays ?? 0 })
                  : job.deadlineDays
                    ? t('deadlineDays', { count: job.deadlineDays, date: due })
                    : t('deadlineDate', { date: due })}
              </li>
              <li className="flex items-center gap-xs">
                <Users className="size-4 text-primary" strokeWidth={1.75} aria-hidden />
                {tCard('applicants', { count: job.applicantCount })}
              </li>
              {job.postedAt ? (
                <li className="text-on-surface-variant">
                  {t('posted', { date: formatDate(job.postedAt) })}
                </li>
              ) : null}
            </ul>
          </Card>

          <Card className="flex flex-col gap-xl p-lg sm:p-xl">
            <section className="flex flex-col gap-md">
              <h2 className="text-h3 text-on-surface">{t('description')}</h2>
              <p className="whitespace-pre-line text-body text-on-surface-variant">
                {job.description}
              </p>
            </section>
            {job.skills.length ? (
              <section className="flex flex-col gap-md border-t border-outline pt-xl">
                <h2 className="text-h4 text-on-surface">{t('skills')}</h2>
                <ul className="flex flex-wrap gap-xs">
                  {job.skills.map((skill) => (
                    <li key={skill.id}>
                      <Badge tone="skill">{skill.name}</Badge>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {job.attachments.length ? (
              <section className="flex flex-col gap-md border-t border-outline pt-xl">
                <h2 className="text-h4 text-on-surface">{t('attachments')}</h2>
                <ul className="flex flex-col gap-sm">
                  {job.attachments.map((file) => (
                    <li key={file.url}>
                      <a
                        href={file.url}
                        download
                        aria-label={t('downloadFile', { name: file.name })}
                        className="flex min-h-11 items-center gap-md rounded-md border border-outline bg-surface-alt px-md py-sm text-body-sm text-on-surface hover:border-primary focus-ring"
                      >
                        <FileText
                          className="size-5 shrink-0 text-primary"
                          strokeWidth={1.75}
                          aria-hidden
                        />
                        <span className="min-w-0 flex-1 truncate">{file.name}</span>
                        <span className="text-caption text-on-surface-variant tabular-nums">
                          {formatFileSize(file.size)}
                        </span>
                        <span className="inline-flex items-center gap-xs text-label text-primary">
                          <Download className="size-4" strokeWidth={1.75} aria-hidden />
                          <span className="hidden sm:inline">{t('download')}</span>
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </Card>
        </div>

        <aside aria-label={t('employer')} className="flex flex-col gap-xl lg:sticky lg:top-xl">
          <Card className="flex flex-col gap-md p-lg sm:p-xl">
            <div className="flex items-center gap-md">
              <Avatar name={job.employer.name} src={job.employer.logoUrl} unoptimized />
              <p className="text-h4 text-on-surface">{job.employer.name}</p>
            </div>
            <EmployerRating rating={job.employer.rating} className="self-start" />
          </Card>
          <ActionPanel job={job} applied={applied} card={card} role={user?.role ?? null} />
        </aside>
      </div>
    </Container>
  );
}

/** The side card under the employer: apply, applied, or why the viewer can't apply. */
async function ActionPanel({
  job,
  applied,
  card,
  role,
}: {
  job: JobDetail;
  applied: JobDetail['viewer']['application'];
  card: Awaited<ReturnType<typeof getApplicantCard>>;
  role: Role | null;
}) {
  const t = await getTranslations('Jobs');
  const { viewer } = job;
  const due = job.deadlineOn ? formatDate(job.deadlineOn) : '';

  if (applied) {
    return <ApplicationPanel taskId={job.id} employer={job.employer.name} application={applied} />;
  }
  if (viewer.isOwner) return <OwnerPanel job={job} />;

  const budget = (
    <div className="flex flex-col gap-xs">
      <p className="text-caption text-on-surface-variant">{t('detail.taskBudget')}</p>
      <p className="text-h2-mobile text-on-surface tabular-nums lg:text-h2">
        {formatRwf(job.budgetRwf)}
      </p>
      <p className="text-caption text-on-surface-variant">{t('detail.paidDirectly')}</p>
    </div>
  );
  const deadline = (
    <div className="flex items-center justify-between gap-md border-t border-outline pt-md text-body-sm">
      <span className="text-on-surface-variant">{t('detail.deadline')}</span>
      <span className="text-label text-on-surface">
        {job.deadlineDays ? t('detail.deadlineValue', { count: job.deadlineDays, date: due }) : due}
      </span>
    </div>
  );

  if (viewer.canApply) {
    const withdrew = viewer.application?.status === ApplicationStatus.WITHDRAWN;
    return (
      <Card className="flex flex-col gap-lg p-lg sm:p-xl">
        {viewer.invited ? (
          <Alert tone="info">
            <span className="inline-flex items-start gap-sm">
              <Mail className="mt-xs size-4 shrink-0" strokeWidth={1.75} aria-hidden />
              {t('blocked.invited', { employer: job.employer.name })}
            </span>
          </Alert>
        ) : null}
        {withdrew ? <Alert tone="info">{t('apply.again')}</Alert> : null}
        {budget}
        {deadline}
        <ApplyDrawer taskId={job.id} title={job.title} budgetRwf={job.budgetRwf} card={card} />
      </Card>
    );
  }

  if (viewer.block === ApplyBlock.SIGNED_OUT) {
    const next = encodeURIComponent(`/jobs/${job.id}`);
    return (
      <Card className="flex flex-col gap-lg p-lg sm:p-xl">
        {budget}
        {deadline}
        <div className="flex flex-col gap-sm border-t border-outline pt-md">
          <h2 className="text-h4 text-on-surface">{t('blocked.signInTitle')}</h2>
          <p className="text-body-sm text-on-surface-variant">{t('blocked.signInBody')}</p>
        </div>
        <ButtonLink href={`/login?next=${next}`} fullWidth>
          {t('blocked.signIn')}
        </ButtonLink>
        <p className="text-center text-body-sm text-on-surface-variant">
          {t('blocked.newHere')}{' '}
          <Link
            href="/courses"
            className="rounded-sm text-label text-primary hover:underline focus-ring"
          >
            {t('blocked.register')}
          </Link>
        </p>
      </Card>
    );
  }

  if (viewer.block === ApplyBlock.NOT_TRAINEE) {
    return (
      <Card className="flex flex-col gap-lg p-lg sm:p-xl">
        {budget}
        {deadline}
        <div className="flex flex-col gap-sm border-t border-outline pt-md">
          <h2 className="text-h4 text-on-surface">{t('blocked.notTraineeTitle')}</h2>
          <p className="text-body-sm text-on-surface-variant">{t('blocked.notTraineeBody')}</p>
        </div>
        {role === Role.EMPLOYER ? (
          <ButtonLink href="/jobs/new" variant="secondary" fullWidth>
            {t('blocked.postJob')}
          </ButtonLink>
        ) : null}
      </Card>
    );
  }

  return (
    <Card className="flex flex-col gap-md p-lg sm:p-xl">
      <h2 className="text-h4 text-on-surface">{t('blocked.closedTitle')}</h2>
      <p className="text-body-sm text-on-surface-variant">{t('blocked.closedBody')}</p>
      <ButtonLink href="/jobs" variant="secondary" fullWidth>
        {t('blocked.browse')}
      </ButtonLink>
    </Card>
  );
}

/** The employer's own task: what happens next at each stage, and the action it needs. */
async function OwnerPanel({ job }: { job: JobDetail }) {
  const t = await getTranslations('Jobs.owner');
  const unpaid = job.status === TaskStatus.PENDING_PAYMENT;
  const hired: TaskStatus[] = [TaskStatus.IN_PROGRESS, TaskStatus.DISPUTED, TaskStatus.COMPLETED];
  const stage =
    unpaid || job.status === TaskStatus.PENDING_APPROVAL || job.status === TaskStatus.REJECTED
      ? job.status
      : job.status === TaskStatus.OPEN
        ? 'LIVE'
        : hired.includes(job.status)
          ? 'HIRED'
          : 'CLOSED';
  const applicantsHref = `/employer/jobs/${job.id}/applicants`;
  return (
    <Card className="flex flex-col gap-md p-lg sm:p-xl">
      <h2 className="text-h4 text-on-surface">{t('title')}</h2>
      <p className="text-body-sm text-on-surface-variant">{t(`body.${stage}`)}</p>
      {job.rejectMessage ? (
        <Alert tone="error">
          <span className="whitespace-pre-line">{job.rejectMessage}</span>
        </Alert>
      ) : null}
      {unpaid ? (
        <>
          <ButtonLink href={`/jobs/new/${job.id}/pay`} fullWidth>
            {t('pay')}
          </ButtonLink>
          <ButtonLink href={`/jobs/new/${job.id}`} variant="secondary" fullWidth>
            {t('edit')}
          </ButtonLink>
        </>
      ) : stage === 'LIVE' || stage === 'HIRED' ? (
        <ButtonLink href={applicantsHref} variant="secondary" fullWidth>
          {t(stage === 'LIVE' ? 'reviewApplicants' : 'seeHired')}
        </ButtonLink>
      ) : (
        <ButtonLink href="/employer/jobs" variant="secondary" fullWidth>
          {t('myJobs')}
        </ButtonLink>
      )}
    </Card>
  );
}
