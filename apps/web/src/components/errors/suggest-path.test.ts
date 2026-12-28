import { describe, expect, it } from 'vitest';
import { editDistance, normalizePath, suggestPath } from './suggest-path';

const KNOWN = [
  '/courses',
  '/internship',
  '/talent',
  '/jobs',
  '/contact',
  '/about',
  '/courses/frontend-development',
];

describe('suggestPath', () => {
  it('counts edits', () => {
    expect(editDistance('cources', 'courses')).toBe(1);
    expect(editDistance('', 'abc')).toBe(3);
    expect(editDistance('same', 'same')).toBe(0);
  });

  it('normalises case, query, hash and trailing slashes', () => {
    expect(normalizePath('/Cources/?q=x#top')).toBe('/cources');
    expect(normalizePath('/')).toBe('/');
  });

  it('suggests the page a typo away', () => {
    expect(suggestPath('/cources', KNOWN)).toBe('/courses');
    expect(suggestPath('/Contct', KNOWN)).toBe('/contact');
    expect(suggestPath('/courses/frontend-developmnt', KNOWN)).toBe(
      '/courses/frontend-development',
    );
  });

  it('suggests nothing for unrelated or very short paths', () => {
    expect(suggestPath('/xyz', KNOWN)).toBeNull();
    expect(suggestPath('/wallet/settings', KNOWN)).toBeNull();
    expect(suggestPath('/', KNOWN)).toBeNull();
  });
});
