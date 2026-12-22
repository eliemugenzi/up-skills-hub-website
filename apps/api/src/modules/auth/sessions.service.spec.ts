import { expiryFor, isSessionActive } from './sessions.service';

const limits = { idleMinutes: 120, rememberDays: 30 };
const now = new Date('2026-12-21T10:00:00Z');
const minutesAgo = (minutes: number) => new Date(now.getTime() - minutes * 60_000);
const later = new Date(now.getTime() + 3_600_000);

describe('isSessionActive (FR-AUTH-11)', () => {
  const base = { revokedAt: null, expiresAt: later, remember: false, lastUsedAt: minutesAgo(5) };

  it('is active when recently used', () => {
    expect(isSessionActive(base, now, limits)).toBe(true);
  });

  it('ends after 2 hours of inactivity without "Remember me"', () => {
    expect(isSessionActive({ ...base, lastUsedAt: minutesAgo(121) }, now, limits)).toBe(false);
  });

  it('has no idle timeout with "Remember me"', () => {
    expect(
      isSessionActive(
        { ...base, remember: true, lastUsedAt: minutesAgo(60 * 24 * 7) },
        now,
        limits,
      ),
    ).toBe(true);
  });

  it('ends when revoked or past its expiry', () => {
    expect(isSessionActive({ ...base, revokedAt: minutesAgo(1) }, now, limits)).toBe(false);
    expect(isSessionActive({ ...base, expiresAt: minutesAgo(1) }, now, limits)).toBe(false);
  });
});

describe('expiryFor', () => {
  it('gives remembered sessions the configured days and others one day', () => {
    expect(expiryFor(true, now, limits).getTime() - now.getTime()).toBe(30 * 86_400_000);
    expect(expiryFor(false, now, limits).getTime() - now.getTime()).toBe(86_400_000);
  });
});
