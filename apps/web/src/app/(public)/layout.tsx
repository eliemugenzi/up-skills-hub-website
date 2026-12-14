import { getTranslations } from 'next-intl/server';
import { type ReactNode } from 'react';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';

/** Header and footer shared by every public page (FR-GLB-01, FR-GLB-05). */
export default async function PublicLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations('Layout');
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-primary px-lg py-sm text-label text-on-primary focus:not-sr-only focus:fixed focus:top-sm focus:left-sm"
      >
        {t('skipToContent')}
      </a>
      <SiteHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
