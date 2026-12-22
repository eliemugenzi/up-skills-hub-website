import { describe, expect, it } from 'vitest';
import { programProgress } from './program-progress.js';

const months = { startedOn: '2026-10-15', durationValue: 3, durationUnit: 'MONTHS' as const };

describe('programProgress (AD3)', () => {
  it('counts whole months from the start day', () => {
    expect(programProgress(months, '2026-10-15')).toEqual({ current: 1, total: 3, unit: 'MONTHS' });
    expect(programProgress(months, '2026-11-14')?.current).toBe(1);
    expect(programProgress(months, '2026-11-15')?.current).toBe(2);
    expect(programProgress(months, '2027-01-20')?.current).toBe(3);
  });

  it('never goes past the last month or before the first', () => {
    expect(programProgress(months, '2027-06-01')?.current).toBe(3);
    expect(programProgress(months, '2026-09-01')?.current).toBe(1);
  });

  it('counts weeks for short programs', () => {
    const weeks = { startedOn: '2026-12-01', durationValue: 6, durationUnit: 'WEEKS' as const };
    expect(programProgress(weeks, '2026-12-14')).toEqual({ current: 2, total: 6, unit: 'WEEKS' });
  });

  it('has nothing to show without a fixed length', () => {
    expect(
      programProgress(
        { startedOn: '2026-12-01', durationValue: null, durationUnit: null },
        '2026-12-20',
      ),
    ).toBeNull();
  });
});
