import { LOGIN_LOCK_MINUTES, LOGIN_MAX_ATTEMPTS } from '@up-skills-hub/shared';
import { afterFailure, minutesLeft } from './login-attempts.service';

const now = new Date('2026-12-21T10:00:00Z');
const minutesAgo = (minutes: number) => new Date(now.getTime() - minutes * 60_000);

describe('afterFailure (FR-AUTH-07)', () => {
  it('starts counting at the first failure', () => {
    expect(afterFailure(null, now)).toEqual({ failedCount: 1, lockedUntil: null });
  });

  it('adds up failures within the window', () => {
    const next = afterFailure({ failedCount: 2, lockedUntil: null, updatedAt: minutesAgo(3) }, now);
    expect(next).toEqual({ failedCount: 3, lockedUntil: null });
  });

  it(`locks for ${LOGIN_LOCK_MINUTES} minutes on failure number ${LOGIN_MAX_ATTEMPTS}`, () => {
    const next = afterFailure(
      { failedCount: LOGIN_MAX_ATTEMPTS - 1, lockedUntil: null, updatedAt: minutesAgo(1) },
      now,
    );
    expect(next.failedCount).toBe(LOGIN_MAX_ATTEMPTS);
    expect(next.lockedUntil).toEqual(new Date(now.getTime() + LOGIN_LOCK_MINUTES * 60_000));
  });

  it('starts again after a quiet window', () => {
    const next = afterFailure(
      { failedCount: 4, lockedUntil: null, updatedAt: minutesAgo(LOGIN_LOCK_MINUTES + 1) },
      now,
    );
    expect(next).toEqual({ failedCount: 1, lockedUntil: null });
  });

  it('starts again once a lock has expired', () => {
    const next = afterFailure(
      { failedCount: 5, lockedUntil: minutesAgo(1), updatedAt: minutesAgo(2) },
      now,
    );
    expect(next).toEqual({ failedCount: 1, lockedUntil: null });
  });

  it('rounds the minutes left up', () => {
    expect(minutesLeft(new Date(now.getTime() + 61_000), now)).toBe(2);
    expect(minutesLeft(new Date(now.getTime() + 1_000), now)).toBe(1);
  });
});
