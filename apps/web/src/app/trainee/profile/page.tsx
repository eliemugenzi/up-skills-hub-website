import { Role } from '@up-skills-hub/shared';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ProfileEditor } from '@/components/talent/profile-editor';
import { ProfileStrength } from '@/components/talent/profile-strength';
import { programLabel } from '@/components/talent/program-label';
import { requireRole } from '@/lib/auth/session';
import { getMyProfile } from '@/lib/data/talent';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('TraineeProfile');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

/** T6 My profile (FR-TRN-01, FR-PRF-01, FR-TAL-03), for trainees and interns. */
export default async function MyProfilePage() {
  await requireRole(Role.TRAINEE);
  const [profile, t] = await Promise.all([getMyProfile(), getTranslations('TraineeProfile')]);

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <div className="flex max-w-prose flex-col gap-sm">
        <h1 className="text-h2-mobile text-on-surface lg:text-h1">{t('title')}</h1>
        <p className="text-body-md text-on-surface-variant">{t('intro')}</p>
      </div>
      {profile.strength < 100 ? (
        <ProfileStrength strength={profile.strength} checklist={profile.checklist} />
      ) : null}
      <ProfileEditor profile={profile} programLabel={programLabel(profile.program, t)} />
    </div>
  );
}
