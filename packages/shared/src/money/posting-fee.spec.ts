import { describe, expect, it } from 'vitest';
import { postingFee } from './posting-fee.js';

const defaults = { feePercent: 1, minimumFeeRwf: 500 };

describe('postingFee', () => {
  it('is 1% of the budget by default', () => {
    expect(postingFee(300_000, defaults)).toBe(3_000);
  });

  it('never goes below the minimum fee', () => {
    expect(postingFee(10_000, defaults)).toBe(500);
  });

  it('rounds up to a whole franc', () => {
    expect(postingFee(123_456, defaults)).toBe(1_235);
    expect(postingFee(100_001, { feePercent: 1.5, minimumFeeRwf: 0 })).toBe(1_501);
  });

  it('refuses budgets that are not whole francs', () => {
    expect(() => postingFee(1000.5, defaults)).toThrow(RangeError);
    expect(() => postingFee(-1, defaults)).toThrow(RangeError);
  });
});
