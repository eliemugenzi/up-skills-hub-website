import { formatDate, formatRwf, TaskStatus, type ThreadDetail } from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';
import { DisputeNote } from '@/components/disputes/dispute-note';
import { OpenDisputeButton } from '@/components/disputes/open-dispute-button';
import { MY_JOB_STATUS_TONES } from '@/components/employer/jobs/my-jobs-format';
import { MarkDoneButton } from '@/components/trainee/jobs/mark-done-button';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';

/**
 * E4 / T4 right column: the hired task's terms. The trainee can mark the
 * work done here, and the employer opens E5 to confirm completion and rate.
 * Either side can open a dispute (FR-HIR-07) while the API allows it.
 */
export function TaskSummary({ thread }: { thread: ThreadDetail }) {
  const t = useTranslations('Messages.summary');
  const tJobs = useTranslations('MyJobs');
  const trainee = thread.viewerRole === 'TRAINEE';
  const canMarkDone =
    trainee && thread.taskStatus === TaskStatus.IN_PROGRESS && !thread.doneMarkedAt;
  return (
    <aside aria-label={t('label')} className="flex flex-col gap-lg p-xl">
      <div className="flex flex-col gap-xs">
        <p className="text-overline text-secondary uppercase">{t('overline')}</p>
        <h2 className="text-h3 text-on-surface">{thread.taskTitle}</h2>
        <p className="text-body-sm text-on-surface-variant">{thread.other.name}</p>
      </div>
      <dl className="flex flex-col gap-md border-y border-outline py-lg text-body-sm">
        <div className="flex items-center justify-between gap-md">
          <dt className="text-on-surface-variant">{t('status')}</dt>
          <dd>
            <Badge tone={MY_JOB_STATUS_TONES[thread.taskStatus]}>
              {tJobs(`statuses.${thread.taskStatus}`)}
            </Badge>
          </dd>
        </div>
        <div className="flex items-center justify-between gap-md">
          <dt className="text-on-surface-variant">{t('agreedBudget')}</dt>
          <dd className="font-semibold text-on-surface tabular-nums">
            {formatRwf(thread.agreedBudgetRwf)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-md">
          <dt className="text-on-surface-variant">{t('dueDate')}</dt>
          <dd className="font-semibold text-on-surface tabular-nums">{formatDate(thread.dueOn)}</dd>
        </div>
      </dl>
      {thread.doneMarkedAt ? (
        <p className="text-body-sm text-success">
          {t('doneOn', { date: formatDate(thread.doneMarkedAt) })}
        </p>
      ) : null}
      {thread.dispute ? <DisputeNote dispute={thread.dispute} /> : null}
      <div className="flex flex-col gap-md">
        {canMarkDone ? (
          <MarkDoneButton
            taskId={thread.taskId}
            title={thread.taskTitle}
            employerName={thread.other.name}
          />
        ) : null}
        {trainee ? (
          <>
            {thread.taskStatus === TaskStatus.COMPLETED ? (
              <ButtonLink href={`/trainee/jobs?tab=completed`} fullWidth>
                {t('completed')}
              </ButtonLink>
            ) : null}
            <ButtonLink href={`/jobs/${thread.taskId}`} variant="secondary" fullWidth>
              {t('viewBrief')}
            </ButtonLink>
          </>
        ) : (
          <>
            {thread.taskStatus === TaskStatus.IN_PROGRESS ? (
              <>
                {thread.doneMarkedAt ? (
                  <p className="text-body-sm text-on-surface-variant">{t('confirmSoon')}</p>
                ) : null}
                <ButtonLink href={`/employer/jobs/${thread.taskId}/complete`} fullWidth>
                  {t('complete')}
                </ButtonLink>
              </>
            ) : thread.taskStatus === TaskStatus.COMPLETED ? (
              <ButtonLink href={`/employer/jobs/${thread.taskId}/complete`} fullWidth>
                {t('completed')}
              </ButtonLink>
            ) : null}
            <ButtonLink
              href={`/employer/jobs/${thread.taskId}/applicants`}
              variant="secondary"
              fullWidth
            >
              {t('openApplicants')}
            </ButtonLink>
          </>
        )}
        {thread.canDispute ? (
          <OpenDisputeButton
            taskId={thread.taskId}
            side={trainee ? 'trainee' : 'employer'}
            fullWidth
          />
        ) : null}
      </div>
    </aside>
  );
}
