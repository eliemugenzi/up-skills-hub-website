import { COUNTRY_CODES } from '@up-skills-hub/shared';
import countries from 'i18n-iso-countries';
import en from 'i18n-iso-countries/langs/en.json';

countries.registerLocale(en);

/** The country most applicants come from; listed first and chosen by default. */
export const DEFAULT_COUNTRY = 'RW';

/**
 * Every country for the registration form (from i18n-iso-countries, the same
 * list the shared schema accepts), with English names: Rwanda first, then A–Z.
 */
export function countryOptions(): { value: string; label: string }[] {
  const named = COUNTRY_CODES.map((code) => ({
    value: code,
    label: countries.getName(code, 'en') ?? code,
  }));
  const first = named.filter((option) => option.value === DEFAULT_COUNTRY);
  const rest = named
    .filter((option) => option.value !== DEFAULT_COUNTRY)
    .sort((a, b) => a.label.localeCompare(b.label, 'en'));
  return [...first, ...rest];
}

/** A country's English name from its ISO code ("RW" → "Rwanda"); the code if unknown. */
export function countryName(code: string): string {
  return countries.getName(code, 'en') ?? code;
}
