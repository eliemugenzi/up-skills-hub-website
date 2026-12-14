import { isActive, NAV_ITEMS } from './nav-items';

describe('navigation', () => {
  it('lists the nine FR-GLB-01 links in order', () => {
    expect(NAV_ITEMS.map((item) => item.key)).toEqual([
      'home',
      'courses',
      'internship',
      'marketplace',
      'services',
      'stories',
      'about',
      'contact',
      'login',
    ]);
  });

  it('matches Home exactly and other sections by prefix', () => {
    expect(isActive('/', '/')).toBe(true);
    expect(isActive('/courses', '/')).toBe(false);
    expect(isActive('/courses/frontend-development', '/courses')).toBe(true);
    expect(isActive('/coursesx', '/courses')).toBe(false);
  });
});
