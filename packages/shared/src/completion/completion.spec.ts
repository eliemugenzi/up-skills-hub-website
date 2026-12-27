import { describe, expect, it } from 'vitest';
import {
  completeTaskSchema,
  employerPaymentsQuerySchema,
  RATING_TAGS,
  rateSchema,
  RatingDirection,
} from './index.js';

describe('completeTaskSchema (E5, FR-HIR-04)', () => {
  const valid = { delivered: true, amountRwf: '290000', method: 'CASH', paidOn: '2026-01-05' };

  it('accepts a payment and coerces the amount', () => {
    expect(completeTaskSchema.parse(valid)).toEqual({
      delivered: true,
      amountRwf: 290_000,
      method: 'CASH',
      paidOn: '2026-01-05',
      reference: undefined,
    });
  });

  it('needs the delivery confirmed, whole francs and a past date', () => {
    expect(completeTaskSchema.safeParse({ ...valid, delivered: false }).success).toBe(false);
    expect(completeTaskSchema.safeParse({ ...valid, amountRwf: 12.5 }).success).toBe(false);
    expect(completeTaskSchema.safeParse({ ...valid, amountRwf: 0 }).success).toBe(false);
    expect(completeTaskSchema.safeParse({ ...valid, paidOn: '2999-01-01' }).success).toBe(false);
    expect(completeTaskSchema.safeParse({ ...valid, method: 'CARD' }).success).toBe(false);
  });

  it('drops an empty reference', () => {
    expect(completeTaskSchema.parse({ ...valid, reference: '  ' }).reference).toBeUndefined();
  });
});

describe('rateSchema (FR-HIR-05)', () => {
  it('takes 1–5 stars, an optional comment of 500 characters and up to 4 tags', () => {
    expect(rateSchema.parse({ stars: 5 })).toEqual({ stars: 5, comment: undefined, tags: [] });
    expect(rateSchema.safeParse({ stars: 0 }).success).toBe(false);
    expect(rateSchema.safeParse({ stars: 6 }).success).toBe(false);
    expect(rateSchema.safeParse({ stars: 4, comment: 'x'.repeat(501) }).success).toBe(false);
    expect(
      rateSchema.safeParse({ stars: 4, tags: [...RATING_TAGS.EMPLOYER_TO_TRAINEE, 'RESPECTFUL'] })
        .success,
    ).toBe(false);
  });

  it('removes repeated tags', () => {
    expect(rateSchema.parse({ stars: 4, tags: ['ON_TIME', 'ON_TIME'] }).tags).toEqual(['ON_TIME']);
  });

  it('keeps each direction’s tags apart', () => {
    const employer = RATING_TAGS[RatingDirection.EMPLOYER_TO_TRAINEE];
    const trainee = RATING_TAGS[RatingDirection.TRAINEE_TO_EMPLOYER];
    expect(employer.some((tag) => trainee.includes(tag))).toBe(false);
  });
});

describe('employerPaymentsQuerySchema (E6)', () => {
  it('defaults to the fees tab and rejects a reversed period', () => {
    expect(employerPaymentsQuerySchema.parse({}).tab).toBe('FEES');
    expect(
      employerPaymentsQuerySchema.safeParse({ from: '2026-02-01', to: '2026-01-01' }).success,
    ).toBe(false);
  });
});
