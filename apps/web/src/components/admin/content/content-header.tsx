import { getTranslations } from 'next-intl/server';
import { type ReactNode } from 'react';
import { LinkTabs } from '@/components/ui/link-tabs';

/** AD13 page head: title, intro, the page's action, and the two tabs. */
export async function ContentHeader({
  active,
  counts,
  action,
}: {
  active: 'services' | 'partners';
  counts: { services: number; partners: number };
  action: ReactNode;
}) {
  const t = await getTranslations('AdminContent');
  return (
    <div className="flex flex-col gap-xl">
      <div className="flex flex-col gap-md lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 max-w-prose flex-col gap-sm">
          <h1 className="text-h2-mobile text-on-surface lg:text-h1">{t('title')}</h1>
          <p className="text-body-md text-on-surface-variant">{t('intro')}</p>
        </div>
        <div className="shrink-0">{action}</div>
      </div>
      <LinkTabs
        label={t('tabsLabel')}
        items={[
          {
            label: t('tabs.services', { count: counts.services }),
            href: '/admin/services',
            active: active === 'services',
          },
          {
            label: t('tabs.partners', { count: counts.partners }),
            href: '/admin/services/partners',
            active: active === 'partners',
          },
        ]}
      />
    </div>
  );
}
