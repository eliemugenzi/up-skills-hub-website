import { lastWeeks, monthStart, quarterStart, weekStart } from './kigali-calendar';

describe('Kigali calendar (AD1 overview)', () => {
  // 31 Dec 2026, 23:30 UTC is already 1 Jan 2027, 01:30 in Kigali.
  const newYearInKigali = new Date('2026-12-31T23:30:00.000Z');

  it('starts the month on the Kigali date, not the UTC one', () => {
    expect(monthStart(newYearInKigali)).toEqual({
      date: '2027-01-01',
      start: new Date('2026-12-31T22:00:00.000Z'),
    });
    expect(monthStart(newYearInKigali, 1).date).toBe('2026-12-01');
  });

  it('finds the quarter', () => {
    expect(quarterStart(new Date('2026-11-15T10:00:00.000Z')).date).toBe('2026-10-01');
    expect(quarterStart(newYearInKigali).date).toBe('2027-01-01');
  });

  it('weeks start on Monday', () => {
    // Tuesday 22 Dec 2026.
    expect(weekStart(new Date('2026-12-22T10:00:00.000Z')).date).toBe('2026-12-21');
    // Sunday 27 Dec 2026 still belongs to the week of the 21st.
    expect(weekStart(new Date('2026-12-27T20:00:00.000Z')).date).toBe('2026-12-21');
    expect(weekStart(new Date('2026-12-22T10:00:00.000Z'), 1).date).toBe('2026-12-14');
  });

  it('lists the last weeks oldest first', () => {
    const weeks = lastWeeks(new Date('2026-12-22T10:00:00.000Z'), 3).map((week) => week.date);
    expect(weeks).toEqual(['2026-12-07', '2026-12-14', '2026-12-21']);
  });
});
