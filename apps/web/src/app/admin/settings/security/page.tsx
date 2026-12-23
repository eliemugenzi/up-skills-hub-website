import { Clock, Lock, Mail } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { SettingsHeader, SettingsSection } from '@/components/admin/settings/settings-header';
import { SettingRow, SettingRows } from '@/components/admin/settings/setting-rows';
import { Badge } from '@/components/ui/badge';
import { getSecuritySettings } from '@/lib/data/admin-settings';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('AdminSettings');
  return {
    title: `${t('tabs.security')} · ${t('metaTitle')}`,
    robots: { index: false, follow: false },
  };
}

/**
 * AD11 Settings → Security: what protects staff sign-in, as the API enforces
 * it. Read-only by decision: the emailed code is switched on the server
 * (ADMIN_LOGIN_CODE), and session and lockout limits are configuration.
 */
export default async function SecurityPage() {
  const [t, settings] = await Promise.all([
    getTranslations('AdminSettings'),
    getSecuritySettings(),
  ]);
  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <SettingsHeader active="security" />
      <SettingsSection title={t('security.title')} intro={t('security.intro')} />
      <SettingRows label={t('security.listLabel')}>
        <SettingRow
          icon={<Mail strokeWidth={1.75} aria-hidden />}
          title={t('security.code')}
          text={settings.adminLoginCode ? t('security.codeText') : t('security.codeOffText')}
          value={
            <Badge tone={settings.adminLoginCode ? 'success' : 'warning'}>
              {settings.adminLoginCode ? t('security.codeOn') : t('security.codeOff')}
            </Badge>
          }
        />
        <SettingRow
          icon={<Clock strokeWidth={1.75} aria-hidden />}
          title={t('security.idle')}
          text={t('security.idleText', {
            minutes: settings.idleMinutes,
            days: settings.rememberDays,
          })}
          value={t('security.idleValue', { minutes: settings.idleMinutes })}
        />
        <SettingRow
          icon={<Lock strokeWidth={1.75} aria-hidden />}
          title={t('security.lock', { attempts: settings.lockAfterAttempts })}
          text={t('security.lockText', {
            attempts: settings.lockAfterAttempts,
            minutes: settings.lockMinutes,
          })}
          value={<Badge tone="success">{t('security.alwaysOn')}</Badge>}
        />
      </SettingRows>
    </div>
  );
}
