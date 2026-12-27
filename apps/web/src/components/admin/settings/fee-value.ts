import { formatRwf, MarketplaceFeeField } from '@up-skills-hub/shared';

/** Formatters from the page's messages ("1.5%", "Day 5"). */
export type FeeFormats = { percent: (value: number) => string; day: (value: number) => string };

/** "1.5%", "500 RWF" or "Day 5", for the confirm dialog and the change history. */
export function feeValue(field: MarketplaceFeeField, value: number, formats: FeeFormats): string {
  if (field === MarketplaceFeeField.FEE_PERCENT) return formats.percent(value);
  if (field === MarketplaceFeeField.TRAINING_FEE_DUE_DAY) return formats.day(value);
  return formatRwf(value);
}
