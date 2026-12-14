import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { AboutIntro } from '@/components/about/about-intro';
import { Achievements } from '@/components/about/achievements';
import { MissionVision } from '@/components/about/mission-vision';
import { TeamGrid } from '@/components/about/team-grid';
import { TrainingApproach } from '@/components/about/training-approach';
import { CtaBand } from '@/components/marketing/cta-band';
import { ButtonLink } from '@/components/ui/button';
import { getSiteContent, listTeamMembers } from '@/lib/data/content';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('About.meta');
  return { title: t('title'), description: t('description') };
}

/**
 * P10 About Us (FR-ABT-01). Built from the Stitch prompt and DESIGN.md §7:
 * there is no export for this screen yet. All content is admin-editable.
 */
export default async function AboutPage() {
  const [t, content, team] = await Promise.all([
    getTranslations('About.cta'),
    getSiteContent(),
    listTeamMembers(),
  ]);

  return (
    <>
      <AboutIntro about={content.about} />
      <MissionVision about={content.about} />
      <Achievements achievements={content.achievements} />
      <TrainingApproach approach={content.about.approach} />
      <TeamGrid team={team} />
      <CtaBand title={t('title')}>
        <ButtonLink href="/courses" surface="dark" className="px-2xl">
          {t('joinTraining')}
        </ButtonLink>
        <ButtonLink href="/talent" variant="accent" surface="dark" className="px-2xl">
          {t('hireTalent')}
        </ButtonLink>
      </CtaBand>
    </>
  );
}
