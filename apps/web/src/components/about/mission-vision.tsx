import { type SiteContent } from '@up-skills-hub/shared';
import { Compass, Target } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Card } from '@/components/ui/card';
import { IconCircle } from '@/components/ui/icon-circle';
import { Section } from '@/components/ui/section';

/** FR-ABT-01: Our Mission and Our Vision as two cards side by side from 640px. */
export async function MissionVision({ about }: { about: SiteContent['about'] }) {
  const t = await getTranslations('About.missionVision');
  const items = [
    { key: 'mission', title: t('mission'), text: about.mission, Icon: Target },
    { key: 'vision', title: t('vision'), text: about.vision, Icon: Compass },
  ];
  return (
    <Section aria-labelledby="mission-title">
      <h2 id="mission-title" className="sr-only">
        {t('title')}
      </h2>
      <ul className="grid grid-cols-1 gap-xl sm:grid-cols-2">
        {items.map(({ key, title, text, Icon }) => (
          <Card as="li" key={key} className="flex flex-col gap-md p-xl sm:p-2xl">
            <IconCircle>
              <Icon strokeWidth={1.75} aria-hidden />
            </IconCircle>
            <h3 className="text-h3 text-on-surface">{title}</h3>
            <p className="text-body-lg text-pretty text-on-surface-variant">{text}</p>
          </Card>
        ))}
      </ul>
    </Section>
  );
}
