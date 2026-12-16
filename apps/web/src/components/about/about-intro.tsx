import { type SiteContent } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { BoldText } from '@/components/ui/bold-text';
import { Media } from '@/components/ui/media';
import { Section, SectionHeader } from '@/components/ui/section';

/**
 * P10 hero: H1, the editable intro paragraphs (with **bold** names) and a
 * wide photo of the training space.
 */
export async function AboutIntro({ about }: { about: SiteContent['about'] }) {
  const t = await getTranslations('About.intro');
  return (
    <Section containerClassName="flex flex-col gap-2xl">
      <div className="flex max-w-prose flex-col gap-lg">
        <SectionHeader level={1} overline={t('overline')} title={t('title')} />
        {about.intro.map((paragraph) => (
          <p key={paragraph} className="text-body-lg text-pretty text-on-surface-variant">
            <BoldText text={paragraph} />
          </p>
        ))}
      </div>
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
