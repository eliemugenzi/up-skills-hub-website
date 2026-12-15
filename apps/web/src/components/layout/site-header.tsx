import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Logo } from '@/components/brand/logo';
import { ButtonLink } from '@/components/ui/button';
import { Container } from '@/components/ui/section';
import { MobileNav } from './mobile-nav';
import { HEADER_ACTIONS, NAV_ITEMS } from './nav-items';
import { NavLinks } from './nav-links';

/**
 * Sticky public header (FR-GLB-01–03, DESIGN.md §6 Top navigation): logo,
 * nine links, "Hire Talent" (secondary) and "Register / Join Training" (primary).
 * The full menu needs 1280px; below that it collapses into the MobileNav.
 *
 * TODO(FR-GLB-04): when a user is logged in, replace "Login" with their name
 * and a menu (My Dashboard, Logout). Needs the auth module (phase 1).
 */
export async function SiteHeader() {
  const t = await getTranslations('Layout');
  const items = NAV_ITEMS.map((item) => ({ href: item.href, label: t(`nav.${item.key}`) }));

  return (
    <header className="sticky top-0 z-40 border-b border-outline bg-surface">
      {/* The full menu needs the extra width at 1280px, so the header spans wider than page content (the export uses 1240px). */}
      <Container className="flex h-18 items-center justify-between gap-md xl:max-w-none xl:px-lg">
        <Link href="/" className="shrink-0 rounded-sm focus-ring">
          <Logo priority />
        </Link>
        <NavLinks items={items} label={t('navLabel')} />
        <div className="flex items-center gap-sm">
          <div className="hidden items-center gap-sm sm:flex">
            <ButtonLink href={HEADER_ACTIONS.hireTalent} variant="hire" size="compact">
              {t('hireTalent')}
            </ButtonLink>
            <ButtonLink href={HEADER_ACTIONS.joinTraining} size="compact">
              {t('joinTraining')}
            </ButtonLink>
          </div>
          <MobileNav
            items={items}
            labels={{
              open: t('openMenu'),
              close: t('closeMenu'),
              title: t('menuTitle'),
              hireTalent: t('hireTalent'),
              joinTraining: t('joinTraining'),
            }}
          />
        </div>
      </Container>
    </header>
  );
}
