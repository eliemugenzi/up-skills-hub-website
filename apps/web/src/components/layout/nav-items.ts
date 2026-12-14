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

/** True when `href` is the current section (Home only matches exactly). */
export function isActive(pathname: string, href: string): boolean {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}
