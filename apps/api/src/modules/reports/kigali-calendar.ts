/**
 * Calendar boundaries in Kigali time (UTC+2 all year, no daylight saving),
 * so "this month" and "this week" on the overview match the office clock
 * whatever the server's time zone is.
 */
const OFFSET_MS = 2 * 60 * 60 * 1000;

export type KigaliDay = {
  /** YYYY-MM-DD in Kigali. */ date: string;
  /** The instant it starts. */ start: Date;
};

function day(year: number, monthIndex: number, date: number): KigaliDay {
  const utcMidnight = Date.UTC(year, monthIndex, date);
  return {
    date: new Date(utcMidnight).toISOString().slice(0, 10),
    start: new Date(utcMidnight - OFFSET_MS),
  };
}

/** The Kigali calendar date of an instant. */
function parts(now: Date) {
  const local = new Date(now.getTime() + OFFSET_MS);
  return {
    year: local.getUTCFullYear(),
    month: local.getUTCMonth(),
    date: local.getUTCDate(),
    weekday: local.getUTCDay(),
  };
}

export function monthStart(now: Date, monthsBack = 0): KigaliDay {
  const { year, month } = parts(now);
  return day(year, month - monthsBack, 1);
}

export function quarterStart(now: Date): KigaliDay {
  const { year, month } = parts(now);
  return day(year, month - (month % 3), 1);
}

/** Monday of the week, `weeksBack` weeks before the current one. */
export function weekStart(now: Date, weeksBack = 0): KigaliDay {
  const { year, month, date, weekday } = parts(now);
  const sinceMonday = (weekday + 6) % 7;
  return day(year, month, date - sinceMonday - weeksBack * 7);
}

/** The Mondays of the last `count` weeks, oldest first, ending with this week. */
export function lastWeeks(now: Date, count: number): KigaliDay[] {
  return Array.from({ length: count }, (_, index) => weekStart(now, count - 1 - index));
}
