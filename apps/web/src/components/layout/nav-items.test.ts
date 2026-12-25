import { Role } from '@up-skills-hub/shared';
import { headerActionsFor, isActive, NAV_ITEMS } from './nav-items';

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

  it('shows each signed-in role only the header buttons that apply to them', () => {
    expect(headerActionsFor(null)).toEqual({ hireTalent: true, joinTraining: true });
    expect(headerActionsFor(Role.TRAINEE)).toEqual({ hireTalent: false, joinTraining: true });
    expect(headerActionsFor(Role.EMPLOYER)).toEqual({ hireTalent: true, joinTraining: false });
    expect(headerActionsFor(Role.ADMIN)).toEqual({ hireTalent: false, joinTraining: false });
  });
});
