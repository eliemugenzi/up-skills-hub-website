import {
  formatDate,
  formatRwf,
  type OverviewActivity,
  type OverviewQueue,
  Role,
} from '@up-skills-hub/shared';
import { Building2, ClipboardList, Receipt, UserCog, UserPlus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { type ReactNode } from 'react';
import { WeeklyChart } from '@/components/admin/overview/weekly-chart';
import { submittedWhen } from '@/components/admin/registrations/registration-format';
import { DashboardGreeting } from '@/components/dashboard/greeting';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { requireRole } from '@/lib/auth/session';
import { getAdminOverview } from '@/lib/data/admin-overview';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('AdminOverview');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

type QueueKey = keyof OverviewQueue;

/** Where each action card leads; null until that screen exists. */
const QUEUE: { key: QueueKey; icon: ReactNode; href: string | null }[] = [
  {
    key: 'newRegistrations',
    icon: <ClipboardList strokeWidth={1.75} aria-hidden />,
    href: '/admin/registrations?status=new',
  },
  {
    key: 'paymentsToConfirm',
    icon: <Receipt strokeWidth={1.75} aria-hidden />,
    href: '/admin/registrations?status=payment-received',
  },
  {
    key: 'readyForAccount',
    icon: <UserPlus strokeWidth={1.75} aria-hidden />,
    href: '/admin/registrations?status=confirmed',
  },
  {
    key: 'employersToApprove',
    icon: <Building2 strokeWidth={1.75} aria-hidden />,
    href: '/admin/employers',
  },
  {
    key: 'unassignedTrainees',
    icon: <UserCog strokeWidth={1.75} aria-hidden />,
    href: '/admin/trainees?trainer=unassigned',
  },
];

const monthName = new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' });

/**
 * AD1 Admin overview: what is waiting, this month's figures, registrations
 * per week and per program, and the latest admin actions (FR-ADM-10).
 */
export default async function AdminOverviewPage() {
  const [user, overview, t, actions] = await Promise.all([
    requireRole(Role.ADMIN),
    getAdminOverview(),
    getTranslations('AdminOverview'),
    getTranslations('AdminTrainees.detail.actions'),
  ]);
  const { queue, month, weekly, topPrograms, activity } = overview;
  const weeklyTotal = weekly.reduce((sum, week) => sum + week.count, 0);
  const topCount = topPrograms[0]?.count ?? 0;

  const change = () => {
    if (!month.registrationsLastMonth) return t('kpis.noLastMonth');
    const percent = Math.round(
      (Math.abs(month.registrations - month.registrationsLastMonth) /
        month.registrationsLastMonth) *
        100,
    );
    const direction =
      month.registrations > month.registrationsLastMonth
        ? 'up'
        : month.registrations < month.registrationsLastMonth
          ? 'down'
          : 'same';
    return t('kpis.vsLastMonth', { change: direction, percent });
  };

  const when = (iso: string) => {
    const at = submittedWhen(iso);
    return at.day === 'today'
      ? t('activity.today', { time: at.time })
      : at.day === 'yesterday'
        ? t('activity.yesterday', { time: at.time })
        : formatDate(iso);
  };
  const actionLabel = (line: OverviewActivity) =>
    actions.has(line.action) ? actions(line.action) : actions('other', { action: line.action });

  return (
    <div className="flex flex-col gap-2xl px-lg py-2xl lg:px-2xl">
      <DashboardGreeting name={user.displayName} />

      <section
        aria-label={t('queueLabel')}
        className="grid gap-lg sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5"
      >
        {QUEUE.map(({ key, icon, href }) => (
          <article
            key={key}
            className="flex flex-col gap-md rounded-lg border border-outline bg-surface p-lg"
          >
            <div className="flex items-start justify-between gap-md">
              <div className="flex flex-col gap-xs">
                <h2 className="text-label text-on-surface-variant">{t(`queue.${key}.title`)}</h2>
                <span className="text-h1 text-on-surface tabular-nums">{queue[key]}</span>
              </div>
              <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-primary-container text-primary [&>svg]:size-6">
                {icon}
              </span>
            </div>
            <p className="text-body-sm text-on-surface-variant">{t(`queue.${key}.text`)}</p>
            <div className="mt-auto">
              {href ? (
                <Link
                  href={href}
                  className={buttonVariants({ variant: 'secondary', size: 'compact' })}
                >
                  {t(`queue.${key}.action`)}
                </Link>
              ) : (
                <span className="inline-flex items-center gap-sm text-label text-on-surface-variant">
                  {t(`queue.${key}.action`)}
                  <Badge tone="neutral">{t('queue.employersToApprove.soon')}</Badge>
                </span>
              )}
            </div>
          </article>
        ))}
      </section>

      <section aria-label={t('monthLabel')} className="grid gap-lg sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          label={t('kpis.registrations', {
            month: monthName.format(new Date(`${month.month}T00:00:00Z`)),
          })}
          value={String(month.registrations)}
          help={change()}
        />
        <Kpi
          label={t('kpis.accountsCreated')}
          value={String(month.accountsCreated)}
          help={t('kpis.accountsHelp')}
        />
        <Kpi
          label={t('kpis.fees')}
          value={formatRwf(month.feesRecorded)}
          help={t('kpis.feesHelp', { count: month.feesCount })}
        />
        <Kpi
          label={t('kpis.active')}
          value={String(month.activeTrainees + month.activeInterns)}
          help={t('kpis.activeHelp', {
            trainees: month.activeTrainees,
            interns: month.activeInterns,
          })}
        />
      </section>

      <div className="grid gap-lg xl:grid-cols-5">
        <Panel
          className="xl:col-span-3"
          title={t('weekly.title')}
          subtitle={t('weekly.period')}
          aside={
            <span className="text-label text-on-surface">
              {t('weekly.total', { count: weeklyTotal })}
            </span>
          }
        >
          <WeeklyChart
            weeks={weekly}
            label={t('weekly.chartLabel', { count: weeklyTotal })}
            weekHeading={t('weekly.week')}
            countHeading={t('weekly.count')}
          />
        </Panel>
        <Panel
          className="xl:col-span-2"
          title={t('programs.title')}
          subtitle={t('programs.period', { date: formatDate(overview.quarter) })}
        >
          {topPrograms.length ? (
            <ol className="flex flex-col gap-lg">
              {topPrograms.map((program) => (
                <li key={program.name} className="flex flex-col gap-xs">
                  <div className="flex items-baseline justify-between gap-md">
                    <span className="text-body-sm text-on-surface">{program.name}</span>
                    <span
                      className="text-label text-on-surface tabular-nums"
                      aria-label={t('programs.count', { count: program.count })}
                    >
                      {program.count}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-surface-alt" aria-hidden>
                    <div
                      className="h-full rounded-full bg-secondary"
                      style={{ width: `${(program.count / topCount) * 100}%` }}
                    />
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-body-sm text-on-surface-variant">{t('programs.empty')}</p>
          )}
        </Panel>
      </div>

      <Panel title={t('activity.title')}>
        {activity.length ? (
          <>
            <ul className="flex flex-col divide-y divide-outline sm:hidden">
              {activity.map((line) => (
                <li key={line.id} className="flex flex-col gap-xs py-md first:pt-0">
                  <span className="text-label text-on-surface">{actionLabel(line)}</span>
                  {line.subject || line.detail ? (
                    <span className="text-body-sm break-words text-on-surface-variant">
                      {[line.subject, line.detail].filter(Boolean).join(' · ')}
                    </span>
                  ) : null}
                  <span className="text-caption text-on-surface-variant">
                    {when(line.at)} · {line.actor ?? t('activity.system')}
                  </span>
                </li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full text-left text-body-sm">
                <thead className="border-b border-outline text-overline text-on-surface-variant uppercase">
                  <tr>
                    <th scope="col" className="px-md py-sm">
                      {t('activity.columns.time')}
                    </th>
                    <th scope="col" className="px-md py-sm">
                      {t('activity.columns.admin')}
                    </th>
                    <th scope="col" className="px-md py-sm">
                      {t('activity.columns.action')}
                    </th>
                    <th scope="col" className="px-md py-sm">
                      {t('activity.columns.item')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline">
                  {activity.map((line) => (
                    <tr key={line.id}>
                      <td className="px-md py-md whitespace-nowrap text-on-surface-variant">
                        {when(line.at)}
                      </td>
                      <td className="px-md py-md text-label whitespace-nowrap text-on-surface">
                        {line.actor ?? t('activity.system')}
                      </td>
                      <td className="px-md py-md text-on-surface">{actionLabel(line)}</td>
                      <td className="px-md py-md text-on-surface-variant">
                        {[line.subject, line.detail].filter(Boolean).join(' · ') || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <p className="text-body-sm text-on-surface-variant">{t('activity.empty')}</p>
        )}
      </Panel>
    </div>
  );
}

function Kpi({ label, value, help }: { label: string; value: string; help: string }) {
  return (
    <div className="flex flex-col gap-xs rounded-lg border border-outline bg-surface p-lg">
      <span className="text-caption text-on-surface-variant">{label}</span>
      <span className="text-h3 text-on-surface tabular-nums">{value}</span>
      <span className="text-caption text-on-surface-variant">{help}</span>
    </div>
  );
}

function Panel({
  title,
  subtitle,
  aside,
  className,
  children,
}: {
  title: string;
  subtitle?: string;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={`flex flex-col gap-lg rounded-lg border border-outline bg-surface p-lg sm:p-xl ${className ?? ''}`}
    >
      <div className="flex items-start justify-between gap-md">
        <div className="flex flex-col gap-xs">
          <h2 className="text-h4 text-on-surface">{title}</h2>
          {subtitle ? (
            <span className="text-caption text-on-surface-variant">{subtitle}</span>
          ) : null}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}
