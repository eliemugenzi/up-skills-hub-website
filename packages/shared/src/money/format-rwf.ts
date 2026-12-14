const rwfNumber = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/**
 * Formats an integer amount of Rwandan francs for display: `300000` →
 * `"300,000 RWF"`. Money is always whole francs (SRD 2.4), so a non-integer
 * is a bug upstream and throws instead of being rounded silently.
 */
export function formatRwf(amount: number): string {
  if (!Number.isSafeInteger(amount)) {
    throw new RangeError(`RWF amounts must be whole numbers, got ${amount}`);
  }
  return `${rwfNumber.format(amount)} RWF`;
}
