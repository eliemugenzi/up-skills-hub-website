import { type SiteContent } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { Media } from '@/components/ui/media';
import { Section, SectionHeader } from '@/components/ui/section';

/** P10 hero: H1, the editable intro paragraph and a wide photo of the training space. */
export async function AboutIntro({ about }: { about: SiteContent['about'] }) {
  const t = await getTranslations('About.intro');
  return (
    <Section tone="alt" containerClassName="flex flex-col gap-3xl">
      <SectionHeader level={1} overline={t('overline')} title={t('title')} intro={about.intro} />
      <Media
        src={about.imageUrl}
        alt={about.imageAlt}
        ratio="16/9"
        sizes="(min-width: 1280px) 1200px, 100vw"
        priority
      />
    </Section>
  );
}
