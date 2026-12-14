import { type SiteContent } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { Card } from '@/components/ui/card';
import { ContentIcon } from '@/components/ui/content-icon';
import { IconCircle } from '@/components/ui/icon-circle';
import { Section, SectionHeader } from '@/components/ui/section';

/** FR-INT-02: the internship benefits as icon cards (Admin-editable). Hidden when there are none. */
export async function InternshipBenefits({
  benefits,
}: {
  benefits: SiteContent['internship']['benefits'];
}) {
  const t = await getTranslations('Internship.benefits');
  if (!benefits.length) return null;
  return (
    <Section aria-labelledby="benefits-title" containerClassName="flex flex-col gap-3xl">
      <SectionHeader id="benefits-title" overline={t('overline')} title={t('title')} />
      <ul className="grid grid-cols-1 gap-xl sm:grid-cols-2 lg:grid-cols-3">
        {benefits.map((benefit) => (
          <Card as="li" key={benefit.title} className="flex flex-col gap-md">
            <IconCircle>
              <ContentIcon name={benefit.icon} />
            </IconCircle>
            <h3 className="text-h4 text-on-surface">{benefit.title}</h3>
            <p className="text-body-sm text-pretty text-on-surface-variant">{benefit.text}</p>
          </Card>
        ))}
      </ul>
    </Section>
  );
}
