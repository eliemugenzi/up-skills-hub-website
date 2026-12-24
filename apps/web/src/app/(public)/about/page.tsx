import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { AboutIntro } from '@/components/about/about-intro';
import { Achievements } from '@/components/about/achievements';
import { MissionVision } from '@/components/about/mission-vision';
import { TeamSection } from '@/components/about/team-section';
import { TrainingApproach } from '@/components/about/training-approach';
import { CtaBand } from '@/components/marketing/cta-band';
import { ButtonLink } from '@/components/ui/button';
import { getSiteContent, listTeam } from '@/lib/data/content';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('About.meta');
  return { title: t('title'), description: t('description') };
}

/**
 * P10 About Us (FR-ABT-01). Built from the Stitch prompt and DESIGN.md §7:
 * there is no export for this screen yet. All content is admin-editable (AD9),
 * including the team, which shows only once an admin has added people.
 */
export default async function AboutPage() {
  const [t, content, team] = await Promise.all([
    getTranslations('About.cta'),
    getSiteContent(),
    listTeam(),
  ]);

  return (
    <>
      <AboutIntro about={content.about} />
      <MissionVision about={content.about} />
      <Achievements achievements={content.achievements} />
      <TrainingApproach approach={content.about.approach} />
      <TeamSection team={team} />
      <CtaBand title={t('title')}>
        <ButtonLink href="/courses" surface="dark" className="px-2xl">
          {t('joinTraining')}
        </ButtonLink>
        <ButtonLink href="/talent" variant="hire" surface="dark" className="px-2xl">
          {t('hireTalent')}
        </ButtonLink>
      </CtaBand>
    </>
  );
}
