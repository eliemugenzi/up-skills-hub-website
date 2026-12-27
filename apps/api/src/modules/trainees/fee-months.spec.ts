import { EnrolmentStatus, FeeMonthStatus } from '@up-skills-hub/shared';
import {
  durationInMonths,
  type FeeScheduleInput,
  feeMonths,
  monthStart,
  monthsBetween,
} from './fee-months';

const base: FeeScheduleInput = {
  startedOn: '2026-11-02',
  status: EnrolmentStatus.ACTIVE,
  feeRwf: 70_000,
  frequency: 'MONTHLY',
  durationMonths: 3,
  dueDay: 5,
  today: '2026-12-27',
  payments: [],
};
const paid = (month: string) => ({
  id: `00000000-0000-4000-8000-0000000000${month.slice(5, 7)}`,
  month,
  amount: 70_000,
  method: 'MTN_MOMO' as const,
  reference: 'MP1',
  paidOn: month,
});

describe('fee months (FR-TRN-01)', () => {
  it('month helpers', () => {
    expect(monthStart('2026-11-20')).toBe('2026-11-01');
    expect(monthStart('2026-11-20', 2)).toBe('2027-01-01');
    expect(monthsBetween('2026-11-02', '2027-01-05')).toBe(2);
    expect(durationInMonths(3, 'MONTHS')).toBe(3);
    expect(durationInMonths(6, 'WEEKS')).toBe(2);
    expect(durationInMonths(null, 'MONTHS')).toBeNull();
  });

  it('lists the program months, paid, due and upcoming', () => {
    const rows = feeMonths({ ...base, payments: [paid('2026-11-01'), paid('2026-12-01')] });
    expect(rows.map((r) => [r.month, r.status, r.dueOn])).toEqual([
      ['2026-11-01', FeeMonthStatus.PAID, '2026-11-05'],
      ['2026-12-01', FeeMonthStatus.PAID, '2026-12-05'],
      ['2027-01-01', FeeMonthStatus.DUE, '2027-01-05'],
    ]);
  });

  it('marks unpaid months past their due day overdue, then one due and the rest upcoming', () => {
    const rows = feeMonths({ ...base, durationMonths: 4 });
    expect(rows.map((r) => r.status)).toEqual([
      FeeMonthStatus.OVERDUE,
      FeeMonthStatus.OVERDUE,
      FeeMonthStatus.DUE,
      FeeMonthStatus.UPCOMING,
    ]);
  });

  it('never makes the first month due before the start date', () => {
    const rows = feeMonths({ ...base, startedOn: '2026-12-20', today: '2026-12-21' });
    expect(rows[0]).toMatchObject({ dueOn: '2026-12-20', status: FeeMonthStatus.OVERDUE });
    expect(feeMonths({ ...base, startedOn: '2026-12-20', today: '2026-12-20' })[0]!.status).toBe(
      FeeMonthStatus.DUE,
    );
  });

  it('runs to the current month without a duration, and a one-off fee is one row', () => {
    expect(feeMonths({ ...base, durationMonths: null })).toHaveLength(2);
    expect(feeMonths({ ...base, frequency: 'ONCE' })).toEqual([
      expect.objectContaining({ month: '2026-11-01', dueOn: '2026-11-02' }),
    ]);
  });

  it('drops future unpaid months once ended, keeps payments for other months', () => {
    const rows = feeMonths({
      ...base,
      status: EnrolmentStatus.COMPLETED,
      payments: [paid('2027-03-01')],
    });
    expect(rows.map((r) => [r.month, r.status])).toEqual([
      ['2026-11-01', FeeMonthStatus.OVERDUE],
      ['2026-12-01', FeeMonthStatus.OVERDUE],
      ['2027-03-01', FeeMonthStatus.PAID],
    ]);
  });

  it('has no rows without a fee', () => {
    expect(feeMonths({ ...base, feeRwf: null })).toEqual([]);
  });
});
