import { Users } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { AdminUsersTable } from '@/components/admin/settings/admin-users-table';
import { InviteAdmin } from '@/components/admin/settings/invite-admin';
import { SettingsHeader, SettingsSection } from '@/components/admin/settings/settings-header';
import { EmptyState } from '@/components/ui/empty-state';
import { listAdminUsers } from '@/lib/data/admin-settings';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('AdminSettings');
  return {
    title: `${t('tabs.users')} · ${t('metaTitle')}`,
    robots: { index: false, follow: false },
  };
}

/**
 * AD11 Settings → Admin users (FR-ADM-10): everyone who can sign in to the
 * admin dashboard. One role for all; invite, resend login details and
 * deactivate (never yourself).
 */
export default async function AdminUsersPage() {
  const [t, users] = await Promise.all([getTranslations('AdminSettings'), listAdminUsers()]);
  const others = users.filter((user) => !user.isYou);

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <SettingsHeader active="users" />
      <SettingsSection title={t('users.title')} intro={t('users.intro')} action={<InviteAdmin />} />
      <AdminUsersTable users={users} />
      {others.length === 0 ? (
        <EmptyState
          icon={<Users strokeWidth={1.75} aria-hidden />}
          title={t('users.empty.title')}
          description={t('users.empty.text')}
        />
      ) : null}
    </div>
  );
}
