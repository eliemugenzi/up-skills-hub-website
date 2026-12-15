import { type SiteContent } from '@up-skills-hub/shared';
import { Eye, Target } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Card } from '@/components/ui/card';
import { IconCircle } from '@/components/ui/icon-circle';
import { Section } from '@/components/ui/section';

/** FR-ABT-01: Our Mission and Our Vision as two cards side by side from 640px. */
export async function MissionVision({ about }: { about: SiteContent['about'] }) {
  const t = await getTranslations('About.missionVision');
  const items = [
    { key: 'mission', title: t('mission'), text: about.mission, Icon: Target },
    { key: 'vision', title: t('vision'), text: about.vision, Icon: Eye },
  ];
  return (
    <Section tone="alt" containerClassName="grid grid-cols-1 items-stretch gap-xl sm:grid-cols-2">
      {items.map(({ key, title, text, Icon }) => (
        <Card
          as="article"
          key={key}
          aria-labelledby={`${key}-title`}
          className="flex h-full flex-col gap-lg p-xl sm:p-2xl"
        >
          <IconCircle>
            <Icon strokeWidth={1.75} aria-hidden />
          </IconCircle>
          <h2 id={`${key}-title`} className="text-h3 text-on-surface">
            {title}
          </h2>
          <p className="text-body-md text-pretty text-on-surface-variant">{text}</p>
        </Card>
      ))}
    </Section>
  );
}
