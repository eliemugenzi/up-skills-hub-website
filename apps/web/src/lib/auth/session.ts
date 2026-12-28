import 'server-only';
import { AUTH_COOKIES, DASHBOARD_PATHS, Role, type SessionUser } from '@up-skills-hub/shared';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { serverApi } from '@/lib/api/server';
import { toUrlValue } from '@/lib/url-enum';

/**
 * The signed-in user, or null. Cached for one request, so layouts and pages
 * can both call it. The API decides: a forged or expired cookie gets null.
 * If the API cannot be reached the visitor counts as signed out, so the login
 * page still renders (and its form reports the failure) instead of crashing;
 * dashboards then send them to login, never in.
 * Visitors without session cookies are signed out without asking the API: the
 * public header calls this on every page, and most visitors are anonymous.
 */
export const getSession = cache(async (): Promise<SessionUser | null> => {
  const jar = await cookies();
  if (!jar.has(AUTH_COOKIES.ACCESS_TOKEN) && !jar.has(AUTH_COOKIES.REFRESH_TOKEN)) return null;
  const api = await serverApi();
  try {
    const { data } = await api.GET('/api/auth/me');
    return data?.user ?? null;
  } catch (cause) {
    console.error('Session check failed: the API did not answer.', cause);
    return null;
  }
});

/** The dashboard a user lands on after login (FR-AUTH-08). */
export function homeFor(user: SessionUser): string {
  return user.mustChangePassword ? '/first-login' : DASHBOARD_PATHS[user.role];
}

/**
 * Only same-site paths inside the user's own area are followed after login,
 * so `?next=` cannot send anyone to another site or another role's pages.
 */
export function safeNext(next: unknown, user: SessionUser): string {
  const home = DASHBOARD_PATHS[user.role];
  if (user.mustChangePassword) return '/first-login';
  if (typeof next !== 'string' || !next.startsWith('/') || next.startsWith('//')) return home;
  if (next === home || next.startsWith(`${home}/`)) return next;
  // Employers also come back to the marketplace pages that sent them to log in
  // (M2 Hire Now, M5–M7 posting and paying, receipts); trainees and interns
  // to the task they wanted to apply to (M3, M4).
  const marketplace =
    (user.role === Role.EMPLOYER && /^\/(jobs|talent|pay|receipts)(\/|$|\?)/.test(next)) ||
    (user.role === Role.TRAINEE && /^\/(jobs(?!\/new)|talent)(\/|$|\?)/.test(next));
  return marketplace && !next.includes('\\') ? next : home;
}

/**
 * FR-AUTH-08: lets the page render only for `role`. Visitors go to the right
 * login, users who must change their password go to /first-login, and other
 * roles go to their own dashboard.
 */
export async function requireRole(role: SessionUser['role']): Promise<SessionUser> {
  const user = await getSession();
  if (!user) {
    const path = (await headers()).get('x-pathname') ?? DASHBOARD_PATHS[role];
    const login =
      role === Role.ADMIN || role === Role.TRAINER
        ? '/admin/login'
        : `/login?as=${toUrlValue(role)}`;
    redirect(`${login}${login.includes('?') ? '&' : '?'}next=${encodeURIComponent(path)}`);
  }
  if (user.mustChangePassword) redirect('/first-login');
  if (user.role !== role) redirect(DASHBOARD_PATHS[user.role]);
  return user;
}
