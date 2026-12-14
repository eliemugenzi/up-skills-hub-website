const shortDate = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Africa/Kigali',
});

/**
 * DESIGN.md §8: dates display as "14 Dec 2026", in Kigali time. Accepts a
 * Date, a timestamp or an ISO string (a bare YYYY-MM-DD is read as that day).
 */
export function formatDate(value: Date | string | number): string {
  const date =
    typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Date(`${value}T12:00:00+02:00`)
      : new Date(value);
  if (Number.isNaN(date.getTime())) throw new RangeError(`Invalid date: ${String(value)}`);
  return shortDate.format(date).replace(/\./g, '');
}
