import { AUTH_COOKIES, Role } from '@up-skills-hub/shared';
import { type NextRequest, NextResponse } from 'next/server';
import { parseSetCookies } from '@/lib/auth/set-cookie';
import { maintenanceStatus } from '@/lib/site-status';

const apiUrl = process.env.API_URL ?? 'http://localhost:4000';
const DASHBOARDS = ['/trainee', '/employer', '/admin', '/trainer'];

/** Pages whose session is refreshed here (dashboards, posting and applying, sign-in). */
const REFRESHED = ['/trainee', '/employer', '/admin', '/trainer', '/jobs', '/pay', '/receipts'];
const REFRESHED_EXACT = ['/login', '/first-login', '/register/employer'];
const isRefreshed = (pathname: string) =>
  REFRESHED_EXACT.includes(pathname) ||
  REFRESHED.some((root) => pathname === root || pathname.startsWith(`${root}/`));

/** S5: what stays reachable in maintenance mode for someone who isn't an admin. */
const isMaintenanceOpen = (pathname: string) =>
  pathname === '/maintenance' || pathname === '/admin' || pathname.startsWith('/admin/');

/** The role in the access token, read without trusting it (the API verifies it). */
function roleOf(token: string | undefined): string | null {
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/')));
    return typeof payload.role === 'string' ? payload.role : null;
  } catch {
    return null;
  }
}

const isDashboard = (pathname: string) =>
  pathname !== '/admin/login' &&
  DASHBOARDS.some((root) => pathname === root || pathname.startsWith(`${root}/`));

/**
 * True when the access token is missing, unreadable or expires within 30
 * seconds. The token is only decoded here, never trusted: the API verifies it.
 */
function needsRefresh(token: string | undefined): boolean {
  if (!token) return true;
  try {
    const payload = JSON.parse(atob(token.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/')));
    return typeof payload.exp !== 'number' || payload.exp * 1000 - Date.now() < 30_000;
  } catch {
    return true;
  }
}

function loginUrl(request: NextRequest): URL {
  const { pathname, search } = request.nextUrl;
  const login = request.nextUrl.clone();
  // Admins and trainers share the staff login (SRD 5.2).
  login.pathname =
    pathname.startsWith('/admin') || pathname.startsWith('/trainer') ? '/admin/login' : '/login';
  // Employer dashboard links open the employer tab (`?as=employer`); the trainee tab is the default.
  const query = new URLSearchParams();
  if (pathname.startsWith('/employer')) query.set('as', 'employer');
  query.set('next', `${pathname}${search}`);
  login.search = query.toString();
  return login;
}

/**
 * Keeps sessions alive and sends logged-out visitors from dashboard URLs to
 * the right login page. When the short-lived access token has expired but
 * the refresh cookie is still there, it asks the API for a new pair and sets
 * the cookies on both this request (so server components see them) and the
 * response (so the browser keeps them). In maintenance mode (S5) it shows
 * everyone but admins the maintenance page; the admin dashboard and its
 * sign-in stay reachable.
 *
 * This is a convenience only: the API enforces every access rule, and a
 * forged cookie gets no data.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const access = request.cookies.get(AUTH_COOKIES.ACCESS_TOKEN)?.value;
  const refresh = request.cookies.get(AUTH_COOKIES.REFRESH_TOKEN)?.value;
  const refreshed: ReturnType<typeof parseSetCookies> = [];

  if (refresh && isRefreshed(pathname) && needsRefresh(access)) {
    const response = await fetch(`${apiUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: {
        cookie: `${AUTH_COOKIES.REFRESH_TOKEN}=${refresh}`,
        // The API rate-limits per visitor, not per web server.
        'x-forwarded-for': request.headers.get('x-forwarded-for') ?? '',
      },
      cache: 'no-store',
    }).catch(() => null);
    if (response) refreshed.push(...parseSetCookies(response));
  }

  for (const cookie of refreshed) {
    if (cookie.value) request.cookies.set(cookie.name, cookie.value);
    else request.cookies.delete(cookie.name);
  }

  const signedIn = request.cookies.has(AUTH_COOKIES.ACCESS_TOKEN);
  const maintenance = isMaintenanceOpen(pathname) ? null : await maintenanceStatus();
  const isAdmin = roleOf(request.cookies.get(AUTH_COOKIES.ACCESS_TOKEN)?.value) === Role.ADMIN;
  let result: NextResponse;
  if (maintenance?.enabled && !isAdmin) {
    // Everyone but admins sees the maintenance page, at the address they asked for.
    result = NextResponse.rewrite(new URL('/maintenance', request.url), {
      status: 503,
      headers: { 'Retry-After': '600', 'Cache-Control': 'no-store' },
    });
  } else if (isDashboard(pathname) && !signedIn) {
    result = NextResponse.redirect(loginUrl(request));
  } else {
    const headers = new Headers(request.headers);
    // Lets server components build a "?next=" link back to this page.
    headers.set('x-pathname', `${pathname}${search}`);
    result = NextResponse.next({ request: { headers } });
  }

  for (const cookie of refreshed) result.cookies.set(cookie.name, cookie.value, cookie.options);
  return result;
}

export const config = {
  // Every page (for maintenance mode); not the API, Next's files or static assets.
  matcher: [
    '/((?!api/|_next/|brand/|favicon|.*\\.(?:png|jpe?g|svg|webp|ico|txt|xml|webmanifest)$).*)',
  ],
};
