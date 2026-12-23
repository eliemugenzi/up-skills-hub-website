import { formatRwf, MARKETPLACE_FEE_DEFAULTS, postingFee } from '@up-skills-hub/shared';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { SettingsHeader, SettingsSection } from '@/components/admin/settings/settings-header';
import { SettingRow, SettingRows } from '@/components/admin/settings/setting-rows';
import { Alert } from '@/components/ui/alert';
import { getEnrolmentInfo } from '@/lib/data/content';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('AdminSettings');
  return {
    title: `${t('tabs.fees')} · ${t('metaTitle')}`,
    robots: { index: false, follow: false },
  };
}

const EXAMPLE_BUDGET_RWF = 300_000;

/**
 * AD11 Settings → Fees & payments, read-only for now (AD11 decision). The
 * posting fee values become admin settings stored in the database with job
 * posting (Phase 3, FR-ADM-05); until then this shows the SRD defaults. The
 * registration fee and MoMo code come from the site content.
 */
export default async function FeesPage() {
  const [t, enrolment] = await Promise.all([getTranslations('AdminSettings'), getEnrolmentInfo()]);
  const fees = MARKETPLACE_FEE_DEFAULTS;

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <SettingsHeader active="fees" />
      <SettingsSection title={t('fees.title')} intro={t('fees.intro')} />
      <Alert tone="info" className="max-w-form">
        {t('fees.later')}
      </Alert>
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
        <SettingRow
          title={t('fees.postingFee')}
          text={t('fees.example', {
            budget: formatRwf(EXAMPLE_BUDGET_RWF),
            fee: formatRwf(postingFee(EXAMPLE_BUDGET_RWF, fees)),
          })}
          value={t('fees.postingFeeValue', { percent: fees.feePercent })}
        />
        <SettingRow title={t('fees.minimumFee')} value={formatRwf(fees.minimumFeeRwf)} />
        <SettingRow title={t('fees.minimumBudget')} value={formatRwf(fees.minimumBudgetRwf)} />
      </SettingRows>
    </div>
  );
}
