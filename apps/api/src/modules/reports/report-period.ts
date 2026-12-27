import { kigaliToday, ReportPeriod } from '@up-skills-hub/shared';

/*
 * AD8 periods, as Kigali calendar dates (inclusive). Pure functions so the
 * presets, the "previous period" and the buckets are unit-tested.
 */

export interface Period {
  preset: ReportPeriod;
  from: string;
  to: string;
}

const DAY_MS = 86_400_000;
const toTime = (date: string) => Date.parse(`${date}T00:00:00Z`);
const toDate = (time: number) => new Date(time).toISOString().slice(0, 10);
export const addDays = (date: string, days: number) => toDate(toTime(date) + days * DAY_MS);
export const daysBetween = (from: string, to: string) => (toTime(to) - toTime(from)) / DAY_MS;

function monthFirst(date: string, monthsBack = 0): string {
  const d = new Date(toTime(date));
  return toDate(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - monthsBack, 1));
}

export function resolvePeriod(
  query: { period: ReportPeriod; from?: string; to?: string },
  now = new Date(),
): Period {
  const today = kigaliToday(now);
  switch (query.period) {
    case ReportPeriod.LAST_MONTH:
      return {
        preset: query.period,
        from: monthFirst(today, 1),
        to: addDays(monthFirst(today), -1),
      };
    case ReportPeriod.THIS_YEAR:
      return { preset: query.period, from: `${today.slice(0, 4)}-01-01`, to: today };
    case ReportPeriod.CUSTOM:
      return { preset: query.period, from: query.from!, to: query.to! };
    default:
      return { preset: ReportPeriod.THIS_MONTH, from: monthFirst(today), to: today };
  }
}

/** The period of the same length just before, for "vs previous period". */
export function previousPeriod(period: Period): { from: string; to: string } {
  const length = daysBetween(period.from, period.to) + 1;
  return { from: addDays(period.from, -length), to: addDays(period.from, -1) };
}

export type Bucket = 'WEEK' | 'MONTH';

/** Weekly buckets for periods up to 13 weeks, monthly beyond. */
export const bucketFor = (period: { from: string; to: string }): Bucket =>
  daysBetween(period.from, period.to) < 91 ? 'WEEK' : 'MONTH';

/** The first day of each bucket the period touches (weeks start on Monday). */
export function bucketStarts(period: { from: string; to: string }, bucket: Bucket): string[] {
  const starts: string[] = [];
  let start = bucketStart(period.from, bucket);
  while (start <= period.to) {
    starts.push(start);
    start = bucket === 'WEEK' ? addDays(start, 7) : monthFirst(addDays(start, 40));
  }
  return starts;
}

export function bucketStart(date: string, bucket: Bucket): string {
  if (bucket === 'MONTH') return monthFirst(date);
  const weekday = new Date(toTime(date)).getUTCDay();
  return addDays(date, -((weekday + 6) % 7));
}

/** The six month starts up to and including the period's last month. */
export function lastSixMonths(to: string): string[] {
  return Array.from({ length: 6 }, (_, index) => monthFirst(to, 5 - index));
}

/**
 * The months the trend charts show: the last six up to the period's end, or
 * every month of the period when it is longer than that.
 */
export function trendMonths(period: { from: string; to: string }): string[] {
  const months = bucketStarts(period, 'MONTH');
  return months.length > 6 ? months : lastSixMonths(period.to);
}
