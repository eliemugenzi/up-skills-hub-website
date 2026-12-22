import { AUTH_COOKIES } from '@up-skills-hub/shared';
import { type CookieOptions, type Response } from 'express';

export interface CookieSettings {
  secure: boolean;
  accessMaxAgeSeconds: number;
}

/**
 * httpOnly, SameSite=Lax cookies on path "/". The web app re-sets them on its
 * own origin when a server action calls the API, so they work wherever the
 * API is hosted.
 */
function base(settings: CookieSettings): CookieOptions {
  return { httpOnly: true, sameSite: 'lax', secure: settings.secure, path: '/' };
}

export function setAccessCookie(res: Response, token: string, settings: CookieSettings): void {
  res.cookie(AUTH_COOKIES.ACCESS_TOKEN, token, {
    ...base(settings),
    maxAge: settings.accessMaxAgeSeconds * 1000,
  });
}

export function setRefreshCookie(
  res: Response,
  token: string,
  maxAgeSeconds: number | undefined,
  settings: CookieSettings,
): void {
  res.cookie(AUTH_COOKIES.REFRESH_TOKEN, token, {
    ...base(settings),
    ...(maxAgeSeconds ? { maxAge: maxAgeSeconds * 1000 } : {}),
  });
}

export function clearAuthCookies(res: Response, settings: CookieSettings): void {
  res.clearCookie(AUTH_COOKIES.ACCESS_TOKEN, base(settings));
  res.clearCookie(AUTH_COOKIES.REFRESH_TOKEN, base(settings));
}
