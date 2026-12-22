import { type HomeProgram } from './index.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * "Month 2 of 3" since enrolment: the current month or week of a program
 * with a fixed length, counted from the day it started and kept within the
 * program's length. Null when the program has no fixed length.
 */
export function programProgress(
  program: Pick<HomeProgram, 'startedOn' | 'durationValue' | 'durationUnit'>,
  today: string,
): { current: number; total: number; unit: 'WEEKS' | 'MONTHS' } | null {
  const { durationValue: total, durationUnit: unit } = program;
  if (!total || !unit) return null;
  const start = new Date(`${program.startedOn}T00:00:00Z`);
  const now = new Date(`${today}T00:00:00Z`);
  if (now < start) return { current: 1, total, unit };
  const elapsed =
    unit === 'WEEKS'
      ? Math.floor((now.getTime() - start.getTime()) / (7 * DAY_MS))
      : (now.getUTCFullYear() - start.getUTCFullYear()) * 12 +
        (now.getUTCMonth() - start.getUTCMonth()) -
        (now.getUTCDate() < start.getUTCDate() ? 1 : 0);
  return { current: Math.min(total, elapsed + 1), total, unit };
}
