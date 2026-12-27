import { ReportPeriod } from '@up-skills-hub/shared';
import {
  bucketFor,
  bucketStarts,
  lastSixMonths,
  trendMonths,
  previousPeriod,
  resolvePeriod,
} from './report-period';

// 15 Mar 2027, 23:30 in Kigali (21:30 UTC).
const now = new Date('2027-03-15T21:30:00Z');

describe('AD8 report periods (FR-ADM-09)', () => {
  it('resolves the presets in Kigali time', () => {
    expect(resolvePeriod({ period: ReportPeriod.THIS_MONTH }, now)).toMatchObject({
      from: '2027-03-01',
      to: '2027-03-15',
    });
    expect(resolvePeriod({ period: ReportPeriod.LAST_MONTH }, now)).toMatchObject({
      from: '2027-02-01',
      to: '2027-02-28',
    });
    expect(resolvePeriod({ period: ReportPeriod.THIS_YEAR }, now)).toMatchObject({
      from: '2027-01-01',
      to: '2027-03-15',
    });
    expect(
      resolvePeriod({ period: ReportPeriod.CUSTOM, from: '2026-11-03', to: '2026-12-02' }, now),
    ).toMatchObject({ from: '2026-11-03', to: '2026-12-02' });
  });

  it('counts the date in Kigali just after midnight UTC+2', () => {
    // 31 Mar 22:30 UTC is already 1 Apr in Kigali.
    const april = new Date('2027-03-31T22:30:00Z');
    expect(resolvePeriod({ period: ReportPeriod.THIS_MONTH }, april).from).toBe('2027-04-01');
  });

  it('compares with the period of the same length just before', () => {
    expect(
      previousPeriod({ preset: ReportPeriod.CUSTOM, from: '2027-03-01', to: '2027-03-15' }),
    ).toEqual({ from: '2027-02-14', to: '2027-02-28' });
  });

  it('uses weeks up to 13 weeks and months beyond', () => {
    expect(bucketFor({ from: '2027-03-01', to: '2027-03-31' })).toBe('WEEK');
    expect(bucketFor({ from: '2027-01-01', to: '2027-06-30' })).toBe('MONTH');
  });

  it('lists the Mondays and month starts the period touches', () => {
    // 1 Mar 2027 is a Monday.
    expect(bucketStarts({ from: '2027-03-03', to: '2027-03-15' }, 'WEEK')).toEqual([
      '2027-03-01',
      '2027-03-08',
      '2027-03-15',
    ]);
    expect(bucketStarts({ from: '2026-11-15', to: '2027-02-02' }, 'MONTH')).toEqual([
      '2026-11-01',
      '2026-12-01',
      '2027-01-01',
      '2027-02-01',
    ]);
    expect(lastSixMonths('2027-03-15')).toEqual([
      '2026-10-01',
      '2026-11-01',
      '2026-12-01',
      '2027-01-01',
      '2027-02-01',
      '2027-03-01',
    ]);
  });

  it('shows six months of trend, or every month of a longer period', () => {
    expect(trendMonths({ from: '2027-03-01', to: '2027-03-15' })).toHaveLength(6);
    const year = trendMonths({ from: '2026-01-01', to: '2026-12-31' });
    expect(year).toHaveLength(12);
    expect(year[0]).toBe('2026-01-01');
  });
});
