import { SiteSection } from '@up-skills-hub/shared';
import {
  BarChart3,
  Compass,
  Info,
  type LucideIcon,
  MapPin,
  PanelBottom,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';

/** AD9's section list, in the export's order. `team` is its own table, not a SiteSection. */
export const SITE_CONTENT_PAGES = [
  { slug: 'hero', section: SiteSection.HERO, icon: Sparkles, view: '/' },
  { slug: 'stats', section: SiteSection.STATS, icon: BarChart3, view: '/' },
  { slug: 'intro', section: SiteSection.INTRO, icon: Info, view: '/' },
  { slug: 'about', section: SiteSection.ABOUT, icon: Target, view: '/about' },
  { slug: 'approach', section: SiteSection.APPROACH, icon: Compass, view: '/about' },
  { slug: 'team', section: null, icon: Users, view: '/about' },
  { slug: 'contact', section: SiteSection.CONTACT, icon: MapPin, view: '/contact' },
  { slug: 'social', section: SiteSection.SOCIAL, icon: PanelBottom, view: '/' },
] as const satisfies readonly {
  slug: string;
  section: SiteSection | null;
  icon: LucideIcon;
  view: string;
}[];

export type SiteContentPage = (typeof SITE_CONTENT_PAGES)[number];
export type SiteContentSlug = SiteContentPage['slug'];

export function siteContentPage(slug: string): SiteContentPage | null {
  return SITE_CONTENT_PAGES.find((page) => page.slug === slug) ?? null;
}
