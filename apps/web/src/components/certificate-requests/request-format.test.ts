import { waited } from './request-format';

describe('waited (FR-CRT-17)', () => {
  it('counts working days only, so a weekend does not make a request overdue', () => {
    // Friday 18 Dec → Monday 21 Dec 2026 is one working day.
    expect(waited('2026-12-18T08:00:00.000Z', new Date('2026-12-21T08:00:00.000Z'))).toEqual({
      days: 1,
      overdue: false,
    });
  });

  it('highlights a request once it has waited more than 5 working days', () => {
    // Monday 14 Dec → Monday 21 Dec 2026 is 5 working days; Tuesday is 6.
    expect(waited('2026-12-14T08:00:00.000Z', new Date('2026-12-21T08:00:00.000Z')).overdue).toBe(
      false,
    );
    expect(waited('2026-12-14T08:00:00.000Z', new Date('2026-12-22T08:00:00.000Z'))).toEqual({
      days: 6,
      overdue: true,
    });
  });
});
