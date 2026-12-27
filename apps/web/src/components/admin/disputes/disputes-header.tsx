import { getTranslations } from 'next-intl/server';
import { LinkTabs } from '@/components/ui/link-tabs';

/** AD14 heading with the Disputes / Reviews sections as tabs. */
export async function DisputesHeader({
  section,
  openCount,
}: {
  section: 'disputes' | 'reviews';
  openCount?: number;
}) {
  const t = await getTranslations('AdminDisputes');
  return (
    <div className="flex flex-col gap-lg">
      <div className="flex flex-col gap-sm">
        <h1 className="text-h2-mobile text-on-surface lg:text-h1">{t('title')}</h1>
        <p className="text-body-md text-on-surface-variant">
          {section === 'disputes' ? t('introDisputes') : t('introReviews')}
        </p>
      </div>
      <LinkTabs
        label={t('sectionsLabel')}
        items={[
          {
            label: t('sections.disputes'),
            href: '/admin/disputes',
            active: section === 'disputes',
            count: openCount || undefined,
          },
          {
            label: t('sections.reviews'),
            href: '/admin/disputes/reviews',
            active: section === 'reviews',
          },
        ]}
      />
    </div>
  );
}
