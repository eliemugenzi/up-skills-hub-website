import { ExternalLink } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { type ReactNode } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { LinkTabs } from '@/components/ui/link-tabs';

export type StoriesTab = 'testimonials' | 'internships' | 'projects' | 'ceo';

const HREFS: Record<StoriesTab, string> = {
  testimonials: '/admin/stories',
  internships: '/admin/stories/internships',
  projects: '/admin/stories/projects',
  ceo: '/admin/stories/ceo',
};

/** AD12 page head: title, intro, the tab's action, and the tabs with their counts. */
export async function StoriesHeader({
  active,
  counts,
  action,
}: {
  active: StoriesTab;
  counts: { testimonials: number; internships: number; projects: number };
  /** The tab's main button; the Success Stories page link is shown when there is none. */
  action?: ReactNode;
}) {
  const t = await getTranslations('AdminStories');
  const tc = await getTranslations('AdminContent');
  const count = (tab: StoriesTab) => (tab === 'ceo' ? undefined : counts[tab]);
  return (
    <div className="flex flex-col gap-xl">
      <div className="flex flex-col gap-md lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 max-w-prose flex-col gap-sm">
          <h1 className="text-h2-mobile text-on-surface lg:text-h1">{t('title')}</h1>
          <p className="text-body-md text-on-surface-variant">{t('intro')}</p>
        </div>
        <div className="flex shrink-0 flex-col gap-sm sm:flex-row">
          <a
            href="/success-stories"
            target="_blank"
            rel="noopener"
            className={buttonVariants({ variant: action ? 'ghost' : 'secondary' })}
          >
            <ExternalLink className="size-5" strokeWidth={1.75} aria-hidden />
            {t('viewPage')}
            <span className="sr-only"> {tc('opensInNewTab')}</span>
          </a>
          {action}
        </div>
      </div>
      <LinkTabs
        label={t('tabsLabel')}
        items={[
          ...(Object.keys(HREFS) as StoriesTab[]).map((tab) => ({
            label: t(`tabs.${tab}`),
            href: HREFS[tab],
            active: tab === active,
            count: count(tab),
          })),
          {
            label: t('tabs.submissions'),
            href: '#submissions',
            active: false,
            soon: t('tabs.soon'),
          },
        ]}
      />
    </div>
  );
}
