import { Role } from '@up-skills-hub/shared';

/**
 * FR-GLB-01: top navigation, in this order. Labels are message keys in the
 * "Layout.nav" namespace. FR-GLB-02: the two header buttons.
 */
export const NAV_ITEMS = [
  { key: 'home', href: '/' },
  { key: 'courses', href: '/courses' },
  { key: 'internship', href: '/internship' },
  { key: 'marketplace', href: '/talent' },
  { key: 'services', href: '/services' },
  { key: 'stories', href: '/success-stories' },
  { key: 'about', href: '/about' },
  { key: 'contact', href: '/contact' },
  { key: 'login', href: '/login' },
] as const;

export const HEADER_ACTIONS = {
  hireTalent: '/talent',
  joinTraining: '/courses',
} as const;

/**
 * Which header buttons a user sees. Visitors get both (FR-GLB-02). Signed-in
 * users get only what applies to them (decided 25 Dec 2026, a deviation from
 * FR-GLB-02): trainees and interns may join another program, employers hire,
 * and admins need neither.
 */
export function headerActionsFor(role: Role | null): {
  hireTalent: boolean;
  joinTraining: boolean;
} {
  switch (role) {
    case Role.TRAINEE:
      return { hireTalent: false, joinTraining: true };
    case Role.EMPLOYER:
      return { hireTalent: true, joinTraining: false };
    case Role.ADMIN:
    case Role.TRAINER:
      return { hireTalent: false, joinTraining: false };
    default:
      return { hireTalent: true, joinTraining: true };
  }
}

/** True when `href` is the current section (Home only matches exactly). */
export function isActive(pathname: string, href: string): boolean {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}
