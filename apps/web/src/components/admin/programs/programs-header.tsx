import { getTranslations } from 'next-intl/server';
import { type ReactNode } from 'react';
import { LinkTabs } from '@/components/ui/link-tabs';

/** AD5 page head: title, how many programs, the tab's action, and the two tabs. */
export async function ProgramsHeader({
  active,
  counts,
  action,
}: {
  active: 'training' | 'internship';
  counts: { training: number };
  action?: ReactNode;
}) {
  const t = await getTranslations('AdminPrograms');
  return (
    <div className="flex flex-col gap-xl">
      <div className="flex flex-col gap-md lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 max-w-prose flex-col gap-sm">
          <h1 className="text-h2-mobile text-on-surface lg:text-h1">{t('title')}</h1>
          <p className="text-body-md text-on-surface-variant">
            {active === 'training'
              ? t('intro', { count: counts.training + 1 })
              : t('internship.intro')}
          </p>
        </div>
        {action ? <div className="flex shrink-0 flex-col gap-sm sm:flex-row">{action}</div> : null}
      </div>
      <LinkTabs
        label={t('tabsLabel')}
        items={[
          {
            label: t('tabs.training'),
            href: '/admin/programs',
            active: active === 'training',
            count: counts.training,
          },
          {
            label: t('tabs.internship'),
            href: '/admin/programs/internship',
            active: active === 'internship',
          },
        ]}
      />
    </div>
  );
}
