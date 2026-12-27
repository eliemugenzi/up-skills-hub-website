import { cookieFrom } from './messages.gateway';
import { safeFileName } from './messages.service';

describe('messages helpers', () => {
  it('reads one cookie from a Cookie header', () => {
    expect(cookieFrom('a=1; ush_access=tok%20en; b=2', 'ush_access')).toBe('tok en');
    expect(cookieFrom('a=1', 'ush_access')).toBeNull();
    expect(cookieFrom(undefined, 'ush_access')).toBeNull();
    expect(cookieFrom('ush_access=%E0%A4%A', 'ush_access')).toBeNull();
  });

  it('cleans file names for display and download headers', () => {
    expect(safeFileName('report "final".pdf')).toBe('report _final_.pdf');
    expect(safeFileName('a\u0000b\nc.zip')).toBe('a_b_c.zip');
    expect(safeFileName('   ')).toBe('file');
    expect(safeFileName('x'.repeat(300))).toHaveLength(200);
  });
});
