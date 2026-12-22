/**
 * Enum values are UPPER_SNAKE_CASE everywhere in code, the API and data, but
 * page URLs keep readable lower kebab-case (NFR-08), so shared links such as
 * `/courses?category=software-development` and `/login?as=employer` keep
 * working. Convert only at the URL edge.
 */

/** `SOFTWARE_DEVELOPMENT` → `software-development`. */
export function toUrlValue(value: string): string {
  return value.toLowerCase().replace(/_/g, '-');
}

/** `software-development` → `SOFTWARE_DEVELOPMENT` when it is one of `options`, else null. */
export function fromUrlValue<T extends string>(
  options: readonly T[],
  value: string | undefined | null,
): T | null {
  if (!value) return null;
  const candidate = value.trim().toUpperCase().replace(/-/g, '_');
  return (options as readonly string[]).includes(candidate) ? (candidate as T) : null;
}
