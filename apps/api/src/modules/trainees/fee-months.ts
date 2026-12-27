import {
  EnrolmentStatus,
  type FeeMonth,
  FeeMonthStatus,
  type PaymentMethod,
} from '@up-skills-hub/shared';

/** What the fee schedule needs from an enrolment and its program. */
export type FeeScheduleInput = {
  startedOn: string;
  status: EnrolmentStatus;
  feeRwf: number | null;
  frequency: 'MONTHLY' | 'ONCE' | null;
  durationMonths: number | null;
  dueDay: number;
  /** Today in Kigali, YYYY-MM-DD. */
  today: string;
  payments: {
    id: string;
    month: string;
    amount: number;
    method: PaymentMethod;
    reference: string | null;
    paidOn: string;
  }[];
};

const pad = (n: number) => String(n).padStart(2, '0');

/** The first day of the month `offset` months after the month of `date`. */
export function monthStart(date: string, offset = 0): string {
  const [year, month] = date.split('-').map(Number) as [number, number];
  const index = year * 12 + (month - 1) + offset;
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}-01`;
}

/** Whole months from the month of `from` to the month of `to` (0 when the same). */
export function monthsBetween(from: string, to: string): number {
  const [fy, fm] = from.split('-').map(Number) as [number, number];
  const [ty, tm] = to.split('-').map(Number) as [number, number];
  return ty * 12 + tm - (fy * 12 + fm);
}

/** Program length in months: weeks round up to whole months of four weeks. */
export function durationInMonths(value: number | null, unit: 'MONTHS' | 'WEEKS' | null) {
  if (!value || !unit) return null;
  return unit === 'MONTHS' ? value : Math.max(1, Math.ceil(value / 4));
}

/**
 * T7 fees (FR-TRN-01): one row per month of the program from its start, each
 * due by the due day (the first month no earlier than the start date). A
 * recorded payment makes it PAID; past its due day it is OVERDUE; the next
 * unpaid month is DUE and later ones UPCOMING. A one-off fee is a single row
 * due on the start date. Without a known duration, months run up to the
 * current one. Once an enrolment has ended, future unpaid months drop out.
 * Payments recorded for other months are always listed.
 */
export function feeMonths(input: FeeScheduleInput): FeeMonth[] {
  if (input.feeRwf === null || input.frequency === null) return [];
  const byMonth = new Map(input.payments.map((payment) => [payment.month, payment]));
  const first = monthStart(input.startedOn);
  const count =
    input.frequency === 'ONCE'
      ? 1
      : (input.durationMonths ?? Math.max(1, monthsBetween(input.startedOn, input.today) + 1));
  const ended = input.status !== EnrolmentStatus.ACTIVE;
  const thisMonth = monthStart(input.today);

  const months = new Set<string>();
  for (let i = 0; i < count; i += 1) months.add(monthStart(first, i));
  for (const payment of input.payments) months.add(payment.month);

  let dueGiven = false;
  const rows: FeeMonth[] = [];
  for (const month of [...months].sort()) {
    const payment = byMonth.get(month) ?? null;
    const dueOn =
      input.frequency === 'ONCE'
        ? input.startedOn
        : maxDate(
            `${month.slice(0, 8)}${pad(input.dueDay)}`,
            month === first ? input.startedOn : month,
          );
    let status: FeeMonthStatus;
    if (payment) status = FeeMonthStatus.PAID;
    else if (input.today > dueOn) status = FeeMonthStatus.OVERDUE;
    else if (ended && month > thisMonth) continue;
    else if (!dueGiven) {
      status = FeeMonthStatus.DUE;
      dueGiven = true;
    } else status = FeeMonthStatus.UPCOMING;
    rows.push({
      month,
      amountRwf: payment?.amount ?? input.feeRwf,
      status,
      dueOn,
      payment: payment
        ? {
            id: payment.id,
            amountRwf: payment.amount,
            method: payment.method,
            reference: payment.reference,
            paidOn: payment.paidOn,
          }
        : null,
    });
  }
  return rows;
}

const maxDate = (a: string, b: string) => (a > b ? a : b);
