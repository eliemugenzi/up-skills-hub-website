import { type SiteContent } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { Card } from '@/components/ui/card';
import { ContentIcon } from '@/components/ui/content-icon';
import { IconCircle } from '@/components/ui/icon-circle';
import { Section, SectionHeader } from '@/components/ui/section';

/** FR-HOME-02: "What is Up Skills Hub", four pillars with an icon and one sentence each. */
export async function Pillars({ intro }: { intro: SiteContent['intro'] }) {
  const t = await getTranslations('Home.pillars');
  return (
    <Section tone="alt" aria-labelledby="pillars-title" containerClassName="flex flex-col gap-3xl">
      <SectionHeader id="pillars-title" overline={t('overline')} title={intro.heading} />
      <ul className="grid grid-cols-1 gap-xl sm:grid-cols-2 lg:grid-cols-4">
        {intro.pillars.map((pillar) => (
          <Card as="li" key={pillar.title} interactive className="flex flex-col gap-md">
            <IconCircle>
              <ContentIcon name={pillar.icon} />
            </IconCircle>
            <h3 className="text-h4 text-on-surface">{pillar.title}</h3>
            <p className="text-body-sm text-on-surface-variant">{pillar.text}</p>
          </Card>
        ))}
      </ul>
    </Section>
  );
}
