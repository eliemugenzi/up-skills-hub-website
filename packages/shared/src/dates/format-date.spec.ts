import { describe, expect, it } from 'vitest';
import { formatDate } from './format-date.js';

describe('formatDate', () => {
  it('formats calendar dates as "14 Dec 2026"', () => {
    expect(formatDate('2026-12-14')).toBe('14 Dec 2026');
    expect(formatDate('2027-01-03')).toBe('3 Jan 2027');
  });

  it('uses Kigali time for timestamps', () => {
    // 23:30 UTC on 13 Dec is 01:30 on 14 Dec in Kigali (UTC+2).
    expect(formatDate('2026-12-13T23:30:00Z')).toBe('14 Dec 2026');
  });

  it('rejects invalid dates', () => {
    expect(() => formatDate('not a date')).toThrow(RangeError);
  });
});
