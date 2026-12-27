import { formatRwf, MarketplaceFeeField } from '@up-skills-hub/shared';

/** "1.5%" or "500 RWF", for the confirm dialog and the change history. */
export function feeValue(
  field: MarketplaceFeeField,
  value: number,
  percent: (value: number) => string,
): string {
  return field === MarketplaceFeeField.FEE_PERCENT ? percent(value) : formatRwf(value);
}
