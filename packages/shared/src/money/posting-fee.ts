/**
 * The Talent Marketplace posting fee (SRD business rules): a percentage of
 * the task budget, rounded up to a whole franc, and never below the minimum
 * fee. Integer RWF only. The percentage and minimum are admin settings; pass
 * them in rather than using constants.
 */
export function postingFee(
  budgetRwf: number,
  rule: { feePercent: number; minimumFeeRwf: number },
): number {
  if (!Number.isInteger(budgetRwf) || budgetRwf < 0) {
    throw new RangeError('The budget must be a whole, non-negative number of francs.');
  }
  // Work in hundredths of a percent so 1.5% is exact, then round up.
  const basisPoints = Math.round(rule.feePercent * 100);
  const fee = Math.ceil((budgetRwf * basisPoints) / 10_000);
  return Math.max(fee, rule.minimumFeeRwf);
}
