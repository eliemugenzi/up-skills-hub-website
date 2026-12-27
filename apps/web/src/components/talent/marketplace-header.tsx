import { getTranslations } from 'next-intl/server';
import { LinkTabs } from '@/components/ui/link-tabs';
import { Container } from '@/components/ui/section';

/**
 * The Talent Marketplace heading and its tabs (M1, M5–M7). Browse Jobs
 * opens with the job pages (Phase 3, PR 4).
 */
export async function MarketplaceHeader({ active = 'talent' }: { active?: 'talent' | 'post' }) {
  const t = await getTranslations('Talent.header');
  return (
    <header className="border-b border-outline bg-surface-alt">
      <Container className="flex flex-col gap-sm pt-2xl lg:pt-3xl">
        <h1 className="text-h1-mobile text-on-surface lg:text-h1">{t('title')}</h1>
        <p className="text-body-lg text-on-surface-variant">{t('intro')}</p>
        <LinkTabs
          label={t('tabsLabel')}
          className="mt-lg border-b-0"
          items={[
            { label: t('browseTalent'), href: '/talent', active: active === 'talent' },
            { label: t('browseJobs'), href: '/jobs', active: false, soon: t('soon') },
            { label: t('postJob'), href: '/jobs/new', active: active === 'post' },
          ]}
        />
      </Container>
    </header>
  );
}
