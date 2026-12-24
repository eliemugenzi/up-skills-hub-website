import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { cn } from '@/lib/cn';
import { SITE_CONTENT_PAGES, type SiteContentSlug } from './sections';

/** AD9's list of sections: links, so each section has its own address. */
export async function SectionNav({ active }: { active: SiteContentSlug }) {
  const t = await getTranslations('AdminSite');
  return (
    <nav
      aria-label={t('sectionsLabel')}
      className="rounded-lg border border-outline bg-surface p-sm"
    >
      <ul className="flex flex-col gap-2xs">
        {SITE_CONTENT_PAGES.map((page) => {
          const Icon = page.icon;
          const current = page.slug === active;
          return (
            <li key={page.slug}>
              <Link
                href={`/admin/content/${page.slug}`}
                aria-current={current ? 'page' : undefined}
                className={cn(
                  'focus-ring flex min-h-11 items-center gap-md rounded-md px-md text-body-sm transition-colors duration-120 ease-out',
                  current
                    ? 'bg-primary-container font-semibold text-on-primary-container'
                    : 'text-on-surface hover:bg-surface-alt',
                )}
              >
                <Icon className="size-5 shrink-0" strokeWidth={1.75} aria-hidden />
                {t(`sections.${page.slug}`)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
