import { describe, expect, it } from 'vitest';
import { formatRwf } from './format-rwf.js';

describe('formatRwf', () => {
  it.each([
    [0, '0 RWF'],
    [500, '500 RWF'],
    [3000, '3,000 RWF'],
    [300000, '300,000 RWF'],
    [1250000, '1,250,000 RWF'],
    [-500, '-500 RWF'],
  ])('formats %i as %s', (amount, expected) => {
    expect(formatRwf(amount)).toBe(expected);
  });

  it('rejects decimals', () => {
    expect(() => formatRwf(10.5)).toThrow(RangeError);
  });

  it('rejects NaN and unsafe integers', () => {
    expect(() => formatRwf(Number.NaN)).toThrow(RangeError);
    expect(() => formatRwf(Number.MAX_SAFE_INTEGER + 1)).toThrow(RangeError);
  });
});
