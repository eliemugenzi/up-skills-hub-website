import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { MaintenanceForm } from '@/components/admin/settings/maintenance-form';
import { SettingsHeader, SettingsSection } from '@/components/admin/settings/settings-header';
import { Alert } from '@/components/ui/alert';
import { getMaintenance } from '@/lib/data/admin-settings';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('AdminSettings');
  return {
    title: `${t('tabs.maintenance')} · ${t('metaTitle')}`,
    robots: { index: false, follow: false },
  };
}

/**
 * AD11 Settings → Maintenance (S5). While it is on, visitors, trainees and
 * employers see the maintenance page and the API refuses their requests;
 * admins keep full access, so they can check the site and turn it off.
 */
export default async function MaintenanceSettingsPage() {
  const [t, maintenance] = await Promise.all([getTranslations('AdminSettings'), getMaintenance()]);
  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <SettingsHeader active="maintenance" />
      <SettingsSection title={t('maintenance.title')} intro={t('maintenance.intro')} />
      {maintenance.enabled ? (
        <Alert tone="error" className="max-w-form">
          {t.rich('maintenance.onNotice', {
            link: (chunks) => (
              <Link href="/maintenance" target="_blank" className="underline focus-ring">
                {chunks}
              </Link>
            ),
          })}
        </Alert>
      ) : null}
      <section className="flex max-w-form flex-col gap-lg rounded-lg border border-outline bg-surface p-lg sm:p-xl">
        <MaintenanceForm maintenance={maintenance} />
      </section>
    </div>
  );
}
