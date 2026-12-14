import { AUTH_COOKIES } from '@up-skills-hub/shared';
import { type NextRequest, NextResponse } from 'next/server';

/**
 * Sends logged-out visitors from dashboard URLs to the right login page.
 * This is a convenience only: the API enforces every access rule, and a
 * forged cookie gets no data.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname === '/admin/login' || request.cookies.has(AUTH_COOKIES.ACCESS_TOKEN)) {
    return NextResponse.next();
  }

  const login = request.nextUrl.clone();
  login.pathname = pathname.startsWith('/admin') ? '/admin/login' : '/login';
  login.search = new URLSearchParams({ next: `${pathname}${search}` }).toString();
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ['/trainee/:path*', '/employer/:path*', '/admin/:path*'],
};
