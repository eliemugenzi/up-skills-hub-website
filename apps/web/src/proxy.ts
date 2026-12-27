import { AUTH_COOKIES } from '@up-skills-hub/shared';
import { type NextRequest, NextResponse } from 'next/server';
import { parseSetCookies } from '@/lib/auth/set-cookie';

const apiUrl = process.env.API_URL ?? 'http://localhost:4000';
const DASHBOARDS = ['/trainee', '/employer', '/admin'];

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
  login.pathname = pathname.startsWith('/admin') ? '/admin/login' : '/login';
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
 * response (so the browser keeps them).
 *
 * This is a convenience only: the API enforces every access rule, and a
 * forged cookie gets no data.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const access = request.cookies.get(AUTH_COOKIES.ACCESS_TOKEN)?.value;
  const refresh = request.cookies.get(AUTH_COOKIES.REFRESH_TOKEN)?.value;
  const refreshed: ReturnType<typeof parseSetCookies> = [];

  if (refresh && needsRefresh(access)) {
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
  let result: NextResponse;
  if (isDashboard(pathname) && !signedIn) {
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
  matcher: [
    '/trainee/:path*',
    '/employer/:path*',
    '/admin/:path*',
    // Browse Jobs, task details and applying (M3, M4) and posting and paying
    // (M5–M7): refreshed here so pages and server actions don't meet an expired token.
    '/jobs/:path*',
    '/pay/:path*',
    '/receipts/:path*',
    '/login',
    '/first-login',
    '/register/employer',
  ],
};
