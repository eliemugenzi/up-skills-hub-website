import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { AccountNameForm, ChangePasswordForm } from '@/components/admin/settings/account-forms';
import { SettingsHeader, SettingsSection } from '@/components/admin/settings/settings-header';
import { Card } from '@/components/ui/card';
import { listAdminUsers } from '@/lib/data/admin-settings';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('AdminSettings');
  return {
    title: `${t('tabs.account')} · ${t('metaTitle')}`,
    robots: { index: false, follow: false },
  };
}

/** AD11 Settings → My account: your name, and changing your password. */
export default async function MyAccountPage() {
  const [t, users] = await Promise.all([getTranslations('AdminSettings'), listAdminUsers()]);
  const me = users.find((user) => user.isYou);

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <SettingsHeader active="account" />
      <SettingsSection title={t('account.title')} intro={t('account.intro')} />
      <div className="flex max-w-form flex-col gap-xl">
        <Card className="flex flex-col gap-lg p-lg lg:p-xl">
          <h3 className="text-h4 text-on-surface">{t('account.profile')}</h3>
          <AccountNameForm name={me?.name ?? ''} email={me?.email ?? ''} />
        </Card>
        <Card className="flex flex-col gap-lg p-lg lg:p-xl">
          <div className="flex flex-col gap-xs">
            <h3 className="text-h4 text-on-surface">{t('account.password')}</h3>
            <p className="text-body-sm text-on-surface-variant">{t('account.passwordIntro')}</p>
          </div>
          <ChangePasswordForm />
        </Card>
      </div>
    </div>
  );
}
