import { describe, expect, it } from 'vitest';
import {
  certificatesFileHref,
  certificatesHref,
  certificatesQuery,
  certificatesViewFrom,
} from './certificate-format';

const PROGRAM = '3f0f4f3c-6e1b-4a4c-9d7b-2a8f7a1c2b3d';

describe('AD15 certificate filters in the URL', () => {
  it('reads kebab-case params and ignores anything unknown', () => {
    expect(
      certificatesViewFrom({
        tab: 'trainers',
        q: '  USH-2026 ',
        program: PROGRAM,
        kind: 'intern',
        status: 'revoked',
        period: '90',
        page: '3',
      }),
    ).toEqual({
      tab: 'trainers',
      q: 'USH-2026',
      program: PROGRAM,
      kind: 'INTERN',
      status: 'REVOKED',
      period: '90',
      page: 3,
    });
    expect(
      certificatesViewFrom({ tab: 'queue', program: 'web', kind: 'x', period: '7', page: '-1' }),
    ).toEqual({
      tab: 'all',
      q: '',
      program: null,
      kind: null,
      status: null,
      period: null,
      page: 1,
    });
  });

  it('round-trips a view through its link', () => {
    const view = certificatesViewFrom({ kind: 'trainee', status: 'valid', page: '2' });
    expect(certificatesHref(view)).toBe('/admin/certificates?kind=trainee&status=valid&page=2');
    expect(certificatesHref({ tab: 'all' })).toBe('/admin/certificates');
  });

  it('turns the period into a from date in Kigali', () => {
    const view = certificatesViewFrom({ period: '30' });
    expect(certificatesQuery(view, new Date('2026-12-28T10:00:00Z')).from).toBe('2026-11-28');
  });

  it('builds the CSV and ZIP links without the page', () => {
    const view = certificatesViewFrom({ status: 'revoked', page: '4' });
    expect(certificatesFileHref('export.csv', view)).toBe(
      '/api/admin/certificates/export.csv?status=REVOKED',
    );
    expect(certificatesFileHref('download.zip', certificatesViewFrom({}))).toBe(
      '/api/admin/certificates/download.zip',
    );
  });
});
