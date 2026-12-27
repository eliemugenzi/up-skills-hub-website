import { type SessionUser } from '@up-skills-hub/shared';
import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/api/server', () => ({ serverApi: vi.fn() }));

const { homeFor, safeNext } = await import('./session');

const user = (overrides: Partial<SessionUser> = {}): SessionUser => ({
  id: '00000000-0000-4000-8000-000000000000',
  role: 'EMPLOYER',
  displayName: 'Test',
  email: 'hr@example.com',
  mustChangePassword: false,
  memberId: null,
  memberKind: null,
  program: null,
  ...overrides,
});

describe('safeNext (FR-AUTH-08)', () => {
  it('follows paths inside the user’s own area', () => {
    expect(safeNext('/employer/tasks?tab=open', user())).toBe('/employer/tasks?tab=open');
  });

  it('brings employers back to the marketplace page that sent them', () => {
    expect(safeNext('/jobs/new', user())).toBe('/jobs/new');
    expect(safeNext('/talent/aline-u', user())).toBe('/talent/aline-u');
    expect(safeNext('/receipts/abc', user())).toBe('/receipts/abc');
    expect(safeNext('/jobsx', user())).toBe('/employer');
    expect(safeNext('/jobs/new', user({ role: 'TRAINEE' }))).toBe('/trainee');
  });

  it('refuses other sites and other roles’ pages', () => {
    expect(safeNext('//evil.example.com', user())).toBe('/employer');
    expect(safeNext('https://evil.example.com', user())).toBe('/employer');
    expect(safeNext('/admin', user())).toBe('/employer');
    expect(safeNext('/employerx', user())).toBe('/employer');
    expect(safeNext(undefined, user())).toBe('/employer');
  });

  it('sends users who must change their password to /first-login', () => {
    expect(safeNext('/trainee', user({ role: 'TRAINEE', mustChangePassword: true }))).toBe(
      '/first-login',
    );
    expect(homeFor(user({ mustChangePassword: true }))).toBe('/first-login');
    expect(homeFor(user({ role: 'ADMIN' }))).toBe('/admin');
  });
});
