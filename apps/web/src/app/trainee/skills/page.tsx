import { Role } from '@up-skills-hub/shared';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Portfolio } from '@/components/talent/portfolio';
import { SkillsEditor } from '@/components/talent/skills-editor';
import { requireRole } from '@/lib/auth/session';
import { getMyProfile, getSkills } from '@/lib/data/talent';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('TraineeProfile');
  return { title: t('skillsMetaTitle'), robots: { index: false, follow: false } };
}

/** T2 Skills & portfolio (FR-TRN-02, FR-TRN-03, FR-PRF-01), for trainees and interns. */
export default async function SkillsPortfolioPage() {
  await requireRole(Role.TRAINEE);
  const [profile, skills, t] = await Promise.all([
    getMyProfile(),
    getSkills(),
    getTranslations('TraineeProfile.skills'),
  ]);

  return (
    <div className="flex flex-col gap-2xl px-lg py-2xl lg:px-2xl">
      <div className="flex max-w-prose flex-col gap-sm">
        <h1 className="text-h2-mobile text-on-surface lg:text-h1">{t('title')}</h1>
        <p className="text-body-md text-on-surface-variant">{t('intro')}</p>
      </div>
      <SkillsEditor
        key={profile.skills.map((skill) => `${skill.id}:${skill.level}`).join(',')}
        initial={profile.skills}
        options={skills}
      />
      <Portfolio projects={profile.projects} skills={profile.skills} />
    </div>
  );
}
