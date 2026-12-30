import {
  type AdminTaskDetail,
  formatDate,
  formatRwf,
  PaymentStatus,
  TaskStatus,
  formatPhone,
} from '@up-skills-hub/shared';
import { Download, FileText } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { type ReactNode } from 'react';
import { kigaliTime } from '@/components/admin/registrations/registration-format';
import { awaitingReview, TASK_STATUS_TONES } from '@/components/admin/tasks/task-format';
import { TaskReviewActions } from '@/components/admin/tasks/task-review-actions';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Breadcrumb } from '@/components/ui/breadcrumb';
import { getAdminTask } from '@/lib/data/admin-tasks';

type Props = { params: Promise<{ id: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function load(id: string) {
  return UUID.test(id) ? getAdminTask(id) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [task, t] = await Promise.all([
    params.then(({ id }) => load(id)),
    getTranslations('AdminTasks'),
  ]);
  return {
    title: task ? t('detail.metaTitle', { title: task.title }) : t('detail.back'),
    robots: { index: false, follow: false },
  };
}

const fileSize = (bytes: number) =>
  bytes >= 1_000_000
    ? `${(bytes / 1_000_000).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1000))} KB`;

/**
 * AD4 task review (FR-ADM-04): what the employer posted, who they are, the
 * posting fee payment, and Approve or Reject while it waits. Reviewed tasks
 * show who decided, when, and why.
 */
export default async function TaskReviewPage({ params }: Props) {
  const { id } = await params;
  const task = await load(id);
  if (!task) notFound();
  const t = await getTranslations('AdminTasks');
  const when = (iso: string | null) => (iso ? `${formatDate(iso)}, ${kigaliTime(iso)}` : '—');
  const pending = awaitingReview(task.status);

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <Breadcrumb
        label={t('detail.breadcrumb')}
        items={[{ label: t('detail.back'), href: '/admin/tasks' }, { label: task.title }]}
      />

      <div className="flex flex-col gap-sm">
        <div className="flex flex-wrap items-center gap-sm">
          <h1 className="text-h2-mobile text-on-surface lg:text-h1">{task.title}</h1>
          <Badge tone={TASK_STATUS_TONES[task.status]}>{t(`statuses.${task.status}`)}</Badge>
        </div>
        {task.submittedAt ? (
          <p className="text-body-sm text-on-surface-variant">
            {t('detail.submitted', {
              date: formatDate(task.submittedAt),
              time: kigaliTime(task.submittedAt),
              reference: task.reference,
            })}
          </p>
        ) : null}
      </div>

      <div className="grid items-start gap-xl lg:grid-cols-3">
        <section className="flex flex-col gap-xl rounded-lg border border-outline bg-surface p-lg sm:p-xl lg:col-span-2">
          <dl className="grid gap-lg rounded-md bg-surface-alt p-lg sm:grid-cols-2">
            <div className="flex flex-col gap-xs">
              <dt className="text-overline text-on-surface-variant uppercase">
                {t('detail.budget')}
              </dt>
              <dd className="text-h3 text-on-surface tabular-nums">{formatRwf(task.budgetRwf)}</dd>
            </div>
            <div className="flex flex-col gap-xs">
              <dt className="text-overline text-on-surface-variant uppercase">
                {t('detail.deadline')}
              </dt>
              <dd className="text-h3 text-on-surface">
                {task.deadlineOn && !pending
                  ? t('detail.deadlineOn', { date: formatDate(task.deadlineOn) })
                  : task.deadlineDays
                    ? t('detail.deadlineDays', { count: task.deadlineDays })
                    : task.deadlineOn
                      ? t('detail.deadlineOn', { date: formatDate(task.deadlineOn) })
                      : '—'}
              </dd>
            </div>
          </dl>

          <Block title={t('detail.description')}>
            <p className="text-body-md break-words whitespace-pre-line text-on-surface">
              {task.description}
            </p>
          </Block>

          <Block title={t('detail.skills')}>
            <ul className="flex flex-wrap gap-xs">
              {task.skills.map((skill) => (
                <li key={skill.id}>
                  <Badge tone="skill">{skill.name}</Badge>
                </li>
              ))}
            </ul>
          </Block>

          <Block title={t('detail.attachments')}>
            {task.attachments.length ? (
              <ul className="flex flex-col gap-sm">
                {task.attachments.map((file) => (
                  <li key={file.url}>
                    <a
                      href={file.url}
                      download
                      aria-label={t('detail.download', { name: file.name })}
                      className="flex min-h-11 items-center gap-md rounded-md border border-outline bg-surface-alt px-md py-sm text-body-sm text-on-surface hover:border-primary focus-ring"
                    >
                      <FileText
                        className="size-5 shrink-0 text-primary"
                        strokeWidth={1.75}
                        aria-hidden
                      />
                      <span className="min-w-0 flex-1 truncate">{file.name}</span>
                      <span className="text-caption text-on-surface-variant tabular-nums">
                        {fileSize(file.size)}
                      </span>
                      <Download className="size-5 text-primary" strokeWidth={1.75} aria-hidden />
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-body-sm text-on-surface-variant">{t('detail.noAttachments')}</p>
            )}
          </Block>
        </section>

        <div className="flex flex-col gap-xl">
          <Panel title={t('detail.employer')}>
            <div className="flex items-center gap-md">
              <Avatar name={task.employer.name} src={task.employer.logoUrl} unoptimized />
              <div className="flex flex-col">
                <span className="text-label text-on-surface">{task.employer.name}</span>
                <span className="text-caption text-success">{t('detail.approvedEmployer')}</span>
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-md border-t border-outline pt-md">
              <Fact label={t('detail.approvedOn')}>
                {task.employerDetails.approvedAt
                  ? formatDate(task.employerDetails.approvedAt)
                  : '—'}
              </Fact>
              <Fact label={t('detail.tasksPosted')}>{task.employerDetails.tasksPosted}</Fact>
              <div className="col-span-2">
                <Fact label={t('detail.contact')}>{task.employerDetails.contactPerson}</Fact>
              </div>
              <div className="col-span-2">
                <Fact label={t('detail.email')}>{task.employerDetails.email}</Fact>
              </div>
              {task.employerDetails.phone ? (
                <div className="col-span-2">
                  <Fact label={t('detail.phone')}>{formatPhone(task.employerDetails.phone)}</Fact>
                </div>
              ) : null}
            </dl>
          </Panel>

          <PaymentPanel task={task} t={t} when={when} />

          {pending ? (
            <Panel title={t('detail.checklistTitle')}>
              <ul className="flex list-disc flex-col gap-xs pl-lg text-body-sm text-on-surface">
                {(t.raw('detail.checklist') as string[]).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <TaskReviewActions task={{ id: task.id, title: task.title, feeRwf: task.feeRwf }} />
            </Panel>
          ) : (
            <Panel title={t('detail.review')}>
              <dl className="flex flex-col gap-md">
                <Fact label={t('detail.reviewedBy')}>{task.reviewedBy ?? '—'}</Fact>
                <Fact label={t('detail.reviewedOn')}>{when(task.reviewedAt)}</Fact>
                {task.status === TaskStatus.REJECTED && task.rejectReason ? (
                  <Fact label={t('detail.rejectReason')}>
                    {t(`rejectReasons.${task.rejectReason}`)}
                  </Fact>
                ) : null}
                {task.rejectMessage ? (
                  <Fact label={t('detail.rejectMessage')}>{task.rejectMessage}</Fact>
                ) : null}
              </dl>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}

function PaymentPanel({
  task,
  t,
  when,
}: {
  task: AdminTaskDetail;
  t: Awaited<ReturnType<typeof getTranslations<'AdminTasks'>>>;
  when: (iso: string | null) => string;
}) {
  const payment = task.payment;
  return (
    <Panel
      title={t('detail.payment')}
      badge={
        payment ? (
          <Badge tone={payment.status === PaymentStatus.PAID ? 'success' : 'neutral'}>
            {t(`paymentStatuses.${payment.status}`)}
          </Badge>
        ) : null
      }
    >
      {payment ? (
        <>
          <dl className="grid grid-cols-2 gap-md">
            <Fact label={t('detail.amount')}>{formatRwf(payment.amountRwf)}</Fact>
            <Fact label={t('detail.method')}>{t(`methods.${payment.method}`)}</Fact>
            <Fact label={t('detail.reference')}>
              <span className="font-mono">{payment.reference}</span>
            </Fact>
            <Fact label={payment.refundedAt ? t('detail.refundedAt') : t('detail.paidAt')}>
              {when(payment.refundedAt ?? payment.paidAt)}
            </Fact>
          </dl>
          {payment.simulated ? (
            <p className="flex flex-wrap items-center gap-sm text-caption text-on-surface-variant">
              <Badge tone="highlight">{t('detail.simulated')}</Badge>
              {t('detail.simulatedNote')}
            </p>
          ) : null}
        </>
      ) : (
        <p className="text-body-sm text-on-surface-variant">{t('detail.noPayment')}</p>
      )}
    </Panel>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-md border-t border-outline pt-lg first-of-type:border-t-0 first-of-type:pt-0">
      <h2 className="text-h4 text-on-surface">{title}</h2>
      {children}
    </div>
  );
}

function Panel({
  title,
  badge,
  children,
}: {
  title: string;
  badge?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-lg rounded-lg border border-outline bg-surface p-lg sm:p-xl">
      <div className="flex items-center justify-between gap-sm">
        <h2 className="text-overline text-on-surface-variant uppercase">{title}</h2>
        {badge}
      </div>
      {children}
    </section>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-xs">
      <dt className="text-caption text-on-surface-variant">{label}</dt>
      <dd className="text-body-md font-semibold break-words whitespace-pre-line text-on-surface">
        {children}
      </dd>
    </div>
  );
}
