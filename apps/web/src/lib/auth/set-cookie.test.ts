import { describe, expect, it } from 'vitest';
import { parseSetCookie } from './set-cookie';

describe('parseSetCookie', () => {
  it('reads the value and options the API sets', () => {
    expect(
      parseSetCookie(
        'ush_access=abc.def; Max-Age=900; Path=/; Expires=Mon, 21 Dec 2026 19:28:21 GMT; HttpOnly; SameSite=Lax',
      ),
    ).toEqual({
      name: 'ush_access',
      value: 'abc.def',
      options: {
        maxAge: 900,
        path: '/',
        expires: new Date('Mon, 21 Dec 2026 19:28:21 GMT'),
        httpOnly: true,
        sameSite: 'lax',
      },
    });
  });

  it('reads a cleared cookie and drops the domain', () => {
    expect(
      parseSetCookie('ush_refresh=; Domain=api.example.com; Path=/; Secure; SameSite=None'),
    ).toEqual({
      name: 'ush_refresh',
      value: '',
      options: { path: '/', secure: true, sameSite: 'none' },
    });
  });

  it('ignores malformed headers', () => {
    expect(parseSetCookie('garbage')).toBeNull();
  });
});
