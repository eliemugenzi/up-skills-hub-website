import {
  formatDate,
  formatRwf,
  REPORT_PERIODS,
  ReportKey,
  ReportPeriod,
  type ReportsResponse,
} from '@up-skills-hub/shared';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ExportDialog } from '@/components/admin/reports/export-dialog';
import { ReportCard } from '@/components/admin/reports/report-card';
import {
  exportHref,
  monthLabel,
  percentChange,
  reportsHref,
  type ReportsView,
  reportsViewFrom,
  weekLabel,
} from '@/components/admin/reports/report-format';
import { BarChart, Legend, LineChart, RankedBars } from '@/components/charts/charts';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { LinkSegments } from '@/components/ui/link-segments';
import { getReports } from '@/lib/data/admin-disputes';
import { toUrlValue } from '@/lib/url-enum';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('AdminReports');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * AD8 Reports (FR-ADM-09): registrations, new accounts (trainees, interns,
 * employers), fees, tasks, ratings and skills for a period, each against the
 * period before, each with its own CSV, and one export for several.
 */
export default async function ReportsPage({ searchParams }: { searchParams: SearchParams }) {
  const view = reportsViewFrom(await searchParams);
  const [t, data] = await Promise.all([getTranslations('AdminReports'), getReports(view)]);

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <div className="flex flex-col gap-sm">
        <h1 className="text-h2-mobile text-on-surface lg:text-h1">{t('title')}</h1>
        {data ? (
          <p className="text-body-md text-on-surface-variant">
            {t('intro', {
              from: formatDate(data.period.from),
              to: formatDate(data.period.to),
            })}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-md lg:flex-row lg:items-center lg:justify-between">
        <LinkSegments
          label={t('periodLabel')}
          className="self-start"
          items={REPORT_PERIODS.map((period) => ({
            label: t(`periods.${period}`),
            href: reportsHref(
              period === ReportPeriod.CUSTOM
                ? { period, from: view.from ?? data?.period.from, to: view.to ?? data?.period.to }
                : { period },
            ),
            active: view.period === period,
          }))}
        />
        {data ? (
          <ExportDialog
            baseHref={exportHref(view)}
            periodText={t('exportDialog.period', {
              from: formatDate(data.period.from),
              to: formatDate(data.period.to),
            })}
          />
        ) : null}
      </div>

      {view.period === ReportPeriod.CUSTOM ? <CustomPeriod view={view} /> : null}

      {data ? <Cards data={data} view={view} /> : <Alert tone="error">{t('custom.invalid')}</Alert>}
    </div>
  );
}

/** A plain GET form, so the custom period lives in the URL with no script. */
async function CustomPeriod({ view }: { view: ReportsView }) {
  const t = await getTranslations('AdminReports.custom');
  return (
    <form
      method="get"
      action="/admin/reports"
      className="flex flex-col gap-md rounded-lg border border-outline bg-surface p-lg sm:flex-row sm:items-end"
    >
      <input type="hidden" name="period" value={toUrlValue(ReportPeriod.CUSTOM)} />
      <div className="flex flex-col gap-xs">
        <label htmlFor="report-from" className="text-label text-on-surface">
          {t('from')}
        </label>
        <Input id="report-from" name="from" type="date" defaultValue={view.from} required />
      </div>
      <div className="flex flex-col gap-xs">
        <label htmlFor="report-to" className="text-label text-on-surface">
          {t('to')}
        </label>
        <Input id="report-to" name="to" type="date" defaultValue={view.to} required />
      </div>
      <Button type="submit" variant="secondary">
        {t('apply')}
      </Button>
    </form>
  );
}

async function Cards({ data, view }: { data: ReportsResponse; view: ReportsView }) {
  const t = await getTranslations('AdminReports');
  const s = (key: string) => t(`series.${key}` as 'series.count');
  const card = (key: ReportKey) => ({
    title: t(`cards.${key}`),
    downloadHref: exportHref(view, [key]),
  });
  const lastMonth = (index: number, length: number) => index === length - 1;
  const bucketLabel = data.registrations.bucket === 'WEEK' ? weekLabel : monthLabel;
  const { accounts, tasks, traineeRating } = data;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-xl xl:grid-cols-2">
      <ReportCard
        {...card(ReportKey.REGISTRATIONS)}
        headline={data.registrations.total}
        delta={{
          kind: 'percent',
          value: percentChange(data.registrations.total, data.registrations.previous),
        }}
      >
        <LineChart
          points={data.registrations.series.map((point) => ({
            label: bucketLabel(point.start),
            value: point.value,
            title: `${bucketLabel(point.start)}: ${point.value}`,
          }))}
          table={{
            caption: t('cards.REGISTRATIONS'),
            headers: [t(`bucket.${data.registrations.bucket}`), s('registrations')],
            rows: data.registrations.series.map((point) => [point.start, point.value]),
          }}
        />
      </ReportCard>

      <ReportCard
        {...card(ReportKey.PROGRAMS)}
        headline={t('programsTop', {
          shown: data.programs.top.length,
          count: data.programs.programCount,
        })}
        delta={{
          kind: 'percent',
          value: percentChange(data.programs.total, data.programs.previous),
        }}
      >
        {data.programs.top.length ? (
          <RankedBars
            items={data.programs.top}
            table={{
              caption: t('cards.PROGRAMS'),
              headers: [s('program'), s('registrations')],
              rows: data.programs.top.map((item) => [item.name, item.count]),
            }}
          />
        ) : (
          <Empty />
        )}
      </ReportCard>

      <ReportCard
        {...card(ReportKey.ACCOUNTS)}
        headline={accounts.total}
        delta={{ kind: 'percent', value: percentChange(accounts.total, accounts.previous) }}
      >
        <Legend
          items={[
            {
              label: t('legend', { name: s('trainees'), count: accounts.trainees }),
              tone: 'primary',
            },
            {
              label: t('legend', { name: s('interns'), count: accounts.interns }),
              tone: 'secondary',
            },
            {
              label: t('legend', { name: s('employers'), count: accounts.employers }),
              tone: 'accent',
            },
          ]}
        />
        <BarChart
          layout="stacked"
          tones={['primary', 'secondary', 'accent']}
          groups={accounts.series.map((point, index) => ({
            label: monthLabel(point.start),
            values: [point.trainees, point.interns, point.employers],
            title: `${monthLabel(point.start)}: ${s('trainees')} ${point.trainees}, ${s('interns')} ${point.interns}, ${s('employers')} ${point.employers}`,
            strong: lastMonth(index, accounts.series.length),
          }))}
          table={{
            caption: t('cards.ACCOUNTS'),
            headers: [t('bucket.MONTH'), s('trainees'), s('interns'), s('employers')],
            rows: accounts.series.map((p) => [p.start, p.trainees, p.interns, p.employers]),
          }}
        />
      </ReportCard>

      <ReportCard
        {...card(ReportKey.REGISTRATION_FEES)}
        headline={formatRwf(data.registrationFees.totalRwf)}
        delta={{
          kind: 'percent',
          value: percentChange(data.registrationFees.totalRwf, data.registrationFees.previousRwf),
        }}
      >
        <MoneyBars series={data.registrationFees.series} caption={t('cards.REGISTRATION_FEES')} />
      </ReportCard>

      <ReportCard
        {...card(ReportKey.TASKS)}
        headline={t('tasksCompleted', { count: tasks.completed })}
        delta={{ kind: 'percent', value: percentChange(tasks.completed, tasks.previousCompleted) }}
      >
        <Legend
          items={[
            { label: t('legend', { name: s('posted'), count: tasks.posted }), tone: 'accent' },
            { label: t('legend', { name: s('approved'), count: tasks.approved }), tone: 'primary' },
            {
              label: t('legend', { name: s('completed'), count: tasks.completed }),
              tone: 'secondary',
            },
          ]}
        />
        <BarChart
          tones={['accent', 'primary', 'secondary']}
          groups={tasks.series.map((point, index) => ({
            label: monthLabel(point.start),
            values: [point.posted, point.approved, point.completed],
            title: `${monthLabel(point.start)}: ${s('posted')} ${point.posted}, ${s('approved')} ${point.approved}, ${s('completed')} ${point.completed}`,
            strong: lastMonth(index, tasks.series.length),
          }))}
          table={{
            caption: t('cards.TASKS'),
            headers: [t('bucket.MONTH'), s('posted'), s('approved'), s('completed')],
            rows: tasks.series.map((p) => [p.start, p.posted, p.approved, p.completed]),
          }}
        />
      </ReportCard>

      <ReportCard
        {...card(ReportKey.POSTING_FEES)}
        headline={formatRwf(data.postingFees.totalRwf)}
        delta={{
          kind: 'percent',
          value: percentChange(data.postingFees.totalRwf, data.postingFees.previousRwf),
        }}
      >
        <MoneyBars series={data.postingFees.series} caption={t('cards.POSTING_FEES')} />
      </ReportCard>

      <ReportCard
        {...card(ReportKey.TRAINEE_RATING)}
        headline={traineeRating.average === null ? t('noRating') : traineeRating.average.toFixed(1)}
        delta={
          traineeRating.average === null
            ? undefined
            : {
                kind: 'points',
                value:
                  traineeRating.previous === null
                    ? null
                    : Math.round((traineeRating.average - traineeRating.previous) * 10) / 10,
              }
        }
      >
        <LineChart
          tone="star"
          max={5}
          valueLabels
          points={traineeRating.series.map((point) => ({
            label: monthLabel(point.start),
            value: point.value,
            title: `${monthLabel(point.start)}: ${point.value ?? t('noRating')}`,
          }))}
          table={{
            caption: t('cards.TRAINEE_RATING'),
            headers: [t('bucket.MONTH'), s('average')],
            rows: traineeRating.series.map((point) => [point.start, point.value ?? '—']),
          }}
        />
      </ReportCard>

      <ReportCard
        {...card(ReportKey.SKILLS)}
        headline={data.skills.total}
        delta={{ kind: 'percent', value: percentChange(data.skills.total, data.skills.previous) }}
      >
        {data.skills.top.length ? (
          <ol className="flex flex-col divide-y divide-outline">
            {data.skills.top.map((skill, index) => (
              <li
                key={skill.name}
                className="flex items-center justify-between gap-md py-sm text-body-sm text-on-surface"
              >
                <span className="flex items-center gap-md">
                  <span className="w-5 text-caption text-on-surface-variant tabular-nums">
                    {index + 1}.
                  </span>
                  {skill.name}
                </span>
                <span className="rounded-full bg-primary-container px-sm py-xs text-caption font-semibold text-on-primary-container tabular-nums">
                  {t('skillsTasks', { count: skill.count })}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <Empty />
        )}
      </ReportCard>
    </div>
  );
}

/** Monthly amounts, the period's last month in the series colour. */
async function MoneyBars({
  series,
  caption,
}: {
  series: { start: string; value: number }[];
  caption: string;
}) {
  const t = await getTranslations('AdminReports');
  return (
    <BarChart
      tones={['primary']}
      groups={series.map((point, index) => ({
        label: monthLabel(point.start),
        values: [point.value],
        title: `${monthLabel(point.start)}: ${formatRwf(point.value)}`,
        strong: index === series.length - 1,
      }))}
      table={{
        caption,
        headers: [t('bucket.MONTH'), t('series.amount')],
        rows: series.map((point) => [point.start, formatRwf(point.value)]),
      }}
    />
  );
}

async function Empty() {
  const t = await getTranslations('AdminReports');
  return <p className="text-body-sm text-on-surface-variant">{t('empty')}</p>;
}
