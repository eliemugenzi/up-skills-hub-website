import { REPORT_PERIODS, ReportPeriod, type ReportKey } from '@up-skills-hub/shared';
import { fromUrlValue, toUrlValue } from '@/lib/url-enum';

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** The AD8 period as read from (and written to) the URL. */
export type ReportsView = { period: ReportPeriod; from?: string; to?: string };

export function reportsViewFrom(
  params: Record<string, string | string[] | undefined>,
): ReportsView {
  const period = fromUrlValue(REPORT_PERIODS, one(params.period)) ?? ReportPeriod.THIS_MONTH;
  if (period !== ReportPeriod.CUSTOM) return { period };
  const from = one(params.from);
  const to = one(params.to);
  return {
    period,
    from: from && ISO_DATE.test(from) ? from : undefined,
    to: to && ISO_DATE.test(to) ? to : undefined,
  };
}

function periodParams(view: ReportsView) {
  const params = new URLSearchParams();
  if (view.period !== ReportPeriod.THIS_MONTH) params.set('period', toUrlValue(view.period));
  if (view.period === ReportPeriod.CUSTOM) {
    if (view.from) params.set('from', view.from);
    if (view.to) params.set('to', view.to);
  }
  return params;
}

export function reportsHref(view: ReportsView): string {
  const query = periodParams(view).toString();
  return `/admin/reports${query ? `?${query}` : ''}`;
}

/** The API's CSV download (through the web app's /api rewrite, with the admin's cookies). */
export function exportHref(view: ReportsView, reports?: ReportKey[]): string {
  const params = new URLSearchParams({ period: view.period });
  if (view.period === ReportPeriod.CUSTOM) {
    if (view.from) params.set('from', view.from);
    if (view.to) params.set('to', view.to);
  }
  if (reports?.length) params.set('reports', reports.join(','));
  return `/api/admin/reports/export?${params.toString()}`;
}

const monthShort = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' });
const dayMonth = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const asDate = (iso: string) => new Date(`${iso}T00:00:00Z`);

export const monthLabel = (start: string) => monthShort.format(asDate(start));
export const weekLabel = (start: string) => dayMonth.format(asDate(start));

/** Change against the previous period, or null when there was nothing before. */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return Math.round(((current - previous) / previous) * 100);
}
