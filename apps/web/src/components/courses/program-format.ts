import { formatRwf, type PaymentFrequency, type ProgramDuration } from '@up-skills-hub/shared';

/** A translator for the `CourseCard` namespace (server or client). */
type Translate = (key: string, values?: Record<string, string | number>) => string;

/**
 * "70,000 RWF / month" or "70,000 RWF, paid once" (exam preparations), or
 * "Fee to be confirmed" while the client has not set it.
 */
export function formatFee(
  t: Translate,
  fee: number | null,
  paymentFrequency: PaymentFrequency,
): string {
  if (fee === null) return t('feeToBeConfirmed');
  return t(paymentFrequency === 'ONCE' ? 'paidOnce' : 'perMonth', { fee: formatRwf(fee) });
}

/** "5 months", "6 weeks", or "Duration to be confirmed". */
export function formatDuration(t: Translate, duration: ProgramDuration | null): string {
  return duration === null
    ? t('durationToBeConfirmed')
    : t('durationValue', { count: duration.value, unit: duration.unit });
}
