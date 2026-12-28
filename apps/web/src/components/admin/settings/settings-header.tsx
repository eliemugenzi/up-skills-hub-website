import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { LinkTabs } from '@/components/ui/link-tabs';

export type SettingsTab = 'users' | 'account' | 'security' | 'fees' | 'maintenance';

const HREFS: Record<SettingsTab, string> = {
  users: '/admin/settings',
  account: '/admin/settings/account',
  security: '/admin/settings/security',
  fees: '/admin/settings/fees',
  maintenance: '/admin/settings/maintenance',
};

/**
 * AD11 Settings: the page title and its tabs. Each tab is its own route, so
 * pages render on the server and can be linked to.
 */
export async function SettingsHeader({ active }: { active: SettingsTab }) {
  const t = await getTranslations('AdminSettings');
  return (
    <div className="flex flex-col gap-lg">
      <h1 className="text-h2-mobile text-on-surface lg:text-h1">{t('title')}</h1>
      <LinkTabs
        label={t('tabsLabel')}
        items={(Object.keys(HREFS) as SettingsTab[]).map((tab) => ({
          label: tab === 'fees' ? `${t('tabs.fees')} · ${t('tabs.later')}` : t(`tabs.${tab}`),
          href: HREFS[tab],
          active: tab === active,
        }))}
      />
    </div>
  );
}

/** The heading and introduction of one tab. */
export function SettingsSection({
  title,
  intro,
  action,
  id,
}: {
  title: string;
  intro: string;
  action?: ReactNode;
  /** Anchor for links into the section, e.g. /admin/settings#trainers. */
  id?: string;
}) {
  return (
    <div
      id={id}
      className="flex scroll-mt-xl flex-col gap-md sm:flex-row sm:items-end sm:justify-between"
    >
      <div className="flex max-w-prose flex-col gap-xs">
        <h2 className="text-h3 text-on-surface">{title}</h2>
        <p className="text-body-sm text-on-surface-variant">{intro}</p>
      </div>
      {action}
    </div>
  );
}
