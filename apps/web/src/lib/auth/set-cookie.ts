/** A cookie from a Set-Cookie header, in the shape Next's `cookies().set` takes. */
export interface ParsedCookie {
  name: string;
  value: string;
  options: {
    path?: string;
    domain?: string;
    maxAge?: number;
    expires?: Date;
    httpOnly?: boolean;
    secure?: boolean;
    sameSite?: 'lax' | 'strict' | 'none';
  };
}

/**
 * Parses one Set-Cookie header. The API sets the session cookies; server
 * actions and the proxy re-set them on the web origin with the same options.
 */
export function parseSetCookie(header: string): ParsedCookie | null {
  const [pair, ...attributes] = header.split(';');
  const eq = pair?.indexOf('=') ?? -1;
  if (!pair || eq <= 0) return null;
  const cookie: ParsedCookie = {
    name: pair.slice(0, eq).trim(),
    value: decodeURIComponent(pair.slice(eq + 1).trim()),
    options: {},
  };
  for (const attribute of attributes) {
    const [rawKey = '', ...rest] = attribute.split('=');
    const key = rawKey.trim().toLowerCase();
    const value = rest.join('=').trim();
    if (key === 'path') cookie.options.path = value;
    else if (key === 'domain') cookie.options.domain = value;
    else if (key === 'max-age') cookie.options.maxAge = Number(value);
    else if (key === 'expires') cookie.options.expires = new Date(value);
    else if (key === 'httponly') cookie.options.httpOnly = true;
    else if (key === 'secure') cookie.options.secure = true;
    else if (key === 'samesite') {
      const sameSite = value.toLowerCase();
      if (sameSite === 'lax' || sameSite === 'strict' || sameSite === 'none') {
        cookie.options.sameSite = sameSite;
      }
    }
  }
  // The API's domain does not apply on the web origin.
  delete cookie.options.domain;
  return cookie;
}

export function parseSetCookies(response: Response): ParsedCookie[] {
  return response.headers
    .getSetCookie()
    .map(parseSetCookie)
    .filter((cookie): cookie is ParsedCookie => cookie !== null);
}
