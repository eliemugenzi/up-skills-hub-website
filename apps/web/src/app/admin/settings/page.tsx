import { Users } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { AdminUsersTable } from '@/components/admin/settings/admin-users-table';
import { InviteAdmin } from '@/components/admin/settings/invite-admin';
import { SettingsHeader, SettingsSection } from '@/components/admin/settings/settings-header';
import { InviteTrainer } from '@/components/admin/trainers/trainer-form';
import { TrainersTable } from '@/components/admin/trainers/trainers-table';
import { EmptyState } from '@/components/ui/empty-state';
import { listAdminUsers } from '@/lib/data/admin-settings';
import { listTrainers, listTrainerSubjects } from '@/lib/data/admin-trainers';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('AdminSettings');
  return {
    title: `${t('tabs.users')} · ${t('metaTitle')}`,
    robots: { index: false, follow: false },
  };
}

/**
 * AD11 Settings → Staff (FR-ADM-10, FR-ADM-14): admins, who manage the
 * platform, and trainers (SRD 5.2), who see their own trainees and review
 * their certificate requests. Invite, resend login details and deactivate
 * (never yourself).
 */
export default async function AdminUsersPage() {
  const [t, tTrainers, users, trainers, subjects] = await Promise.all([
    getTranslations('AdminSettings'),
    getTranslations('AdminTrainers'),
    listAdminUsers(),
    listTrainers(),
    listTrainerSubjects(),
  ]);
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
      <SettingsSection
        id="trainers"
        title={tTrainers('sectionTitle')}
        intro={tTrainers('sectionIntro')}
        action={<InviteTrainer subjects={subjects} />}
      />
      <TrainersTable trainers={trainers} subjects={subjects} />
    </div>
  );
}
