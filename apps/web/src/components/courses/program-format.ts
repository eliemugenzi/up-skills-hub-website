import { formatRwf, type ProgramDuration } from '@up-skills-hub/shared';

/** A translator for the `CourseCard` namespace (server or client). */
type Translate = (key: string, values?: Record<string, string | number>) => string;

/** "70,000 RWF / month", or "Fee to be confirmed" while the client has not set it. */
export function formatMonthlyFee(t: Translate, monthlyFee: number | null): string {
  return monthlyFee === null
    ? t('feeToBeConfirmed')
    : t('perMonth', { fee: formatRwf(monthlyFee) });
}

/** "5 months", "6 weeks", or "Duration to be confirmed". */
export function formatDuration(t: Translate, duration: ProgramDuration | null): string {
  return duration === null
    ? t('durationToBeConfirmed')
    : t('durationValue', { count: duration.value, unit: duration.unit });
}
