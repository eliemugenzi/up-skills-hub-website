import { type AdminTaskSummary, formatDate, formatRwf } from '@up-skills-hub/shared';
import { CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { kigaliTime } from '@/components/admin/registrations/registration-format';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { awaitingReview, TASK_STATUS_TONES } from './task-format';

/**
 * AD4 list: a table on wide screens and cards on phones. Each task opens on
 * its own page, where the admin approves or rejects it.
 */
export async function TaskTable({ tasks }: { tasks: AdminTaskSummary[] }) {
  const t = await getTranslations('AdminTasks');
  const dateOf = (task: AdminTaskSummary) => {
    const iso = awaitingReview(task.status)
      ? task.submittedAt
      : (task.reviewedAt ?? task.submittedAt);
    return iso ? `${formatDate(iso)}, ${kigaliTime(iso)}` : '—';
  };
  const pending = tasks.some((task) => awaitingReview(task.status));
  const feeBadge = (task: AdminTaskSummary) => (
    <Badge tone={task.feePaid ? 'success' : 'neutral'}>
      {task.feePaid ? <CheckCircle2 className="size-3.5" strokeWidth={1.75} aria-hidden /> : null}
      {t(task.feePaid ? 'table.feePaid' : 'table.feeRefunded', { fee: formatRwf(task.feeRwf) })}
    </Badge>
  );
  const action = (task: AdminTaskSummary) =>
    awaitingReview(task.status)
      ? { label: t('table.review'), aria: t('table.reviewTask', { title: task.title }) }
      : { label: t('table.view'), aria: t('table.viewTask', { title: task.title }) };

  return (
    <>
      <div className="hidden overflow-x-auto rounded-lg border border-outline bg-surface lg:block">
        <table className="w-full text-left">
          <caption className="sr-only">{t('table.label')}</caption>
          <thead className="border-b border-outline bg-surface-alt">
            <tr className="text-overline text-on-surface-variant uppercase">
              <th scope="col" className="px-md py-md">
                {t('table.title')}
              </th>
              <th scope="col" className="px-md py-md">
                {t('table.employer')}
              </th>
              <th scope="col" className="px-md py-md">
                {t('table.budget')}
              </th>
              <th scope="col" className="px-md py-md">
                {t('table.fee')}
              </th>
              <th scope="col" className="px-md py-md">
                {t('table.skills')}
              </th>
              <th scope="col" className="px-md py-md">
                {pending ? t('table.submitted') : t('table.reviewed')}
              </th>
              <th scope="col" className="px-md py-md">
                {t('table.status')}
              </th>
              <th scope="col" className="px-md py-md text-right">
                {t('table.action')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline">
            {tasks.map((task) => (
              <tr key={task.id} className="text-body-sm text-on-surface">
                <th scope="row" className="max-w-80 px-md py-md text-label font-semibold">
                  {task.title}
                  <span className="block text-caption font-normal text-on-surface-variant">
                    {task.reference}
                  </span>
                </th>
                <td className="px-md py-md">
                  <span className="flex items-center gap-sm">
                    <Avatar
                      name={task.employer.name}
                      src={task.employer.logoUrl}
                      size="sm"
                      unoptimized
                    />
                    {task.employer.name}
                  </span>
                </td>
                <td className="px-md py-md font-semibold whitespace-nowrap tabular-nums">
                  {formatRwf(task.budgetRwf)}
                </td>
                <td className="px-md py-md whitespace-nowrap">{feeBadge(task)}</td>
                <td className="max-w-56 px-md py-md">
                  <span className="flex flex-wrap gap-xs">
                    {task.skills.map((skill) => (
                      <Badge key={skill.id} tone="skill">
                        {skill.name}
                      </Badge>
                    ))}
                  </span>
                </td>
                <td className="px-md py-md whitespace-nowrap tabular-nums">{dateOf(task)}</td>
                <td className="px-md py-md">
                  <Badge tone={TASK_STATUS_TONES[task.status]}>
                    {t(`statuses.${task.status}`)}
                  </Badge>
                </td>
                <td className="px-md py-md text-right">
                  <Link
                    href={`/admin/tasks/${task.id}`}
                    aria-label={action(task).aria}
                    className={cn(
                      buttonVariants({
                        variant: awaitingReview(task.status) ? 'secondary' : 'ghost',
                        size: 'compact',
                      }),
                    )}
                  >
                    {action(task).label}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="flex flex-col gap-md lg:hidden">
        {tasks.map((task) => (
          <li key={task.id}>
            <Link
              href={`/admin/tasks/${task.id}`}
              aria-label={action(task).aria}
              className="flex flex-col gap-sm rounded-lg border border-outline bg-surface p-lg hover:border-primary focus-ring"
            >
              <span className="flex flex-wrap items-center justify-between gap-sm">
                <span className="text-label font-semibold text-on-surface">{task.title}</span>
                <Badge tone={TASK_STATUS_TONES[task.status]}>{t(`statuses.${task.status}`)}</Badge>
              </span>
              <span className="text-body-sm text-on-surface">
                {task.employer.name} · {formatRwf(task.budgetRwf)}
              </span>
              <span className="flex flex-wrap gap-xs">
                {feeBadge(task)}
                {task.skills.map((skill) => (
                  <Badge key={skill.id} tone="skill">
                    {skill.name}
                  </Badge>
                ))}
              </span>
              <span className="text-caption text-on-surface-variant">{dateOf(task)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
