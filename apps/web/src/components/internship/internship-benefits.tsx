import { type SiteContent } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { ContentIcon } from '@/components/ui/content-icon';
import { IconCircle } from '@/components/ui/icon-circle';
import { Section, SectionHeader } from '@/components/ui/section';

/**
 * FR-INT-02 "What you will gain": the Admin-editable benefits as small panels
 * in secondary-container (DESIGN.md §3 benefit panels). Hidden when there are none.
 */
export async function InternshipBenefits({
  benefits,
}: {
  benefits: SiteContent['internship']['benefits'];
}) {
  const t = await getTranslations('Internship.benefits');
  if (!benefits.length) return null;
  return (
    <Section tone="alt" aria-labelledby="benefits-title" containerClassName="flex flex-col gap-3xl">
      <SectionHeader id="benefits-title" overline={t('overline')} title={t('title')} />
      <ul className="grid grid-cols-1 gap-lg sm:grid-cols-2 lg:grid-cols-4">
        {benefits.map((benefit) => (
          <li
            key={benefit.title}
            className="flex flex-col gap-sm rounded-lg bg-secondary-container p-lg"
          >
            <IconCircle size="sm" className="bg-surface text-secondary">
              <ContentIcon name={benefit.icon} />
            </IconCircle>
            <h3 className="text-h4 text-on-secondary-container">{benefit.title}</h3>
            <p className="text-body-sm text-pretty text-on-surface-variant">{benefit.text}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}
