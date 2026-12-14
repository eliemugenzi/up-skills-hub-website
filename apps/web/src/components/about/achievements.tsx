import { type SiteContent } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { ContentIcon } from '@/components/ui/content-icon';
import { IconCircle } from '@/components/ui/icon-circle';
import { Section, SectionHeader } from '@/components/ui/section';

/** FR-ABT-01 Our Achievements: large admin-editable figures. Hidden when there are none. */
export async function Achievements({
  achievements,
}: {
  achievements: SiteContent['achievements'];
}) {
  const t = await getTranslations('About.achievements');
  if (!achievements.length) return null;
  return (
    <Section
      tone="alt"
      aria-labelledby="achievements-title"
      containerClassName="flex flex-col gap-3xl"
    >
      <SectionHeader id="achievements-title" overline={t('overline')} title={t('title')} />
      <dl className="grid grid-cols-1 gap-xl sm:grid-cols-2 lg:grid-cols-4">
        {achievements.map((stat) => (
          <div
            key={stat.label}
            className="flex flex-col gap-md rounded-lg border border-outline bg-surface p-xl"
          >
            <IconCircle>
              <ContentIcon name={stat.icon} />
            </IconCircle>
            <div className="flex flex-col-reverse gap-xs">
              <dt className="text-body-md text-on-surface-variant">{stat.label}</dt>
              <dd className="text-h1-mobile text-on-surface tabular-nums lg:text-h1">
                {stat.value}
              </dd>
            </div>
          </div>
        ))}
      </dl>
    </Section>
  );
}
