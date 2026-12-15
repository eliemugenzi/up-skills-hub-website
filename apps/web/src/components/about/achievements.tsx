import { type SiteContent } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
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
    <Section aria-labelledby="achievements-title" containerClassName="flex flex-col gap-3xl">
      <SectionHeader id="achievements-title" overline={t('overline')} title={t('title')} />
      <dl className="grid grid-cols-1 gap-xl sm:grid-cols-2 lg:grid-cols-4">
        {achievements.map((stat) => (
          <div
            key={stat.label}
            className="flex flex-col-reverse justify-end gap-xs rounded-lg border border-outline bg-surface-alt p-xl"
          >
            <dt className="flex flex-col gap-xs">
              <span className="text-label text-on-surface">{stat.label}</span>
              {stat.description ? (
                <span className="text-body-sm text-on-surface-variant">{stat.description}</span>
              ) : null}
            </dt>
            <dd className="text-h1-mobile text-primary tabular-nums lg:text-h1">{stat.value}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}
