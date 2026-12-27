import { formatRwf } from '@up-skills-hub/shared';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { FeeHistory } from '@/components/admin/settings/fee-history';
import { FeesForm } from '@/components/admin/settings/fees-form';
import { SettingsHeader, SettingsSection } from '@/components/admin/settings/settings-header';
import { SettingRow, SettingRows } from '@/components/admin/settings/setting-rows';
import { getEnrolmentInfo } from '@/lib/data/content';
import { getMarketplaceFees } from '@/lib/data/admin-fees';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('AdminSettings');
  return {
    title: `${t('tabs.fees')} · ${t('metaTitle')}`,
    robots: { index: false, follow: false },
  };
}

/**
 * AD11 Settings → Fees & payments (FR-ADM-05). The posting fee rules are
 * admin settings stored in the database, edited here with a confirm step and
 * a change history. The registration fee and MoMo code stay read-only (AD11
 * decision); they come from the site content.
 */
export default async function FeesPage() {
  const [t, enrolment, { fees, history }] = await Promise.all([
    getTranslations('AdminSettings'),
    getEnrolmentInfo(),
    getMarketplaceFees(),
  ]);

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <SettingsHeader active="fees" />
      <SettingsSection title={t('fees.title')} intro={t('fees.intro')} />

      <section className="flex max-w-form flex-col gap-lg rounded-lg border border-outline bg-surface p-lg sm:p-xl">
        <div className="flex flex-col gap-xs">
          <h3 className="text-h4 text-on-surface">{t('fees.postingTitle')}</h3>
          <p className="text-body-sm text-on-surface-variant">{t('fees.postingIntro')}</p>
        </div>
        <FeesForm fees={fees} />
      </section>

      <section className="flex max-w-form flex-col gap-md">
        <div className="flex flex-col gap-xs">
          <h3 className="text-h4 text-on-surface">{t('fees.registrationTitle')}</h3>
          <p className="text-body-sm text-on-surface-variant">{t('fees.registrationNote')}</p>
        </div>
        <SettingRows label={t('fees.listLabel')}>
          <SettingRow
            title={t('fees.registrationFee')}
            value={formatRwf(enrolment.registrationFee)}
          />
          <SettingRow
            title={t('fees.momo')}
            value={t('fees.momoValue', {
              code: enrolment.mobileMoney.code,
              name: enrolment.mobileMoney.name,
            })}
          />
        </SettingRows>
      </section>

      <section className="flex max-w-form flex-col gap-md">
        <h3 className="text-h4 text-on-surface">{t('fees.historyTitle')}</h3>
        <FeeHistory history={history} />
      </section>
    </div>
  );
}
