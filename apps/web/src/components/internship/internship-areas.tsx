import { type SiteContent } from '@up-skills-hub/shared';
import { Check } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Card } from '@/components/ui/card';
import { ContentIcon } from '@/components/ui/content-icon';
import { Section, SectionHeader } from '@/components/ui/section';

/** P5 "Available internship areas": fields of study grouped by area (Admin-editable). */
export async function InternshipAreas({ areas }: { areas: SiteContent['internship']['areas'] }) {
  const t = await getTranslations('Internship.areas');
  if (!areas.length) return null;
  return (
    <Section aria-labelledby="areas-title" containerClassName="flex flex-col gap-3xl">
      <SectionHeader id="areas-title" overline={t('overline')} title={t('title')} />
      <ul className="grid grid-cols-1 gap-xl lg:grid-cols-3">
        {areas.map((area) => (
          <Card as="li" key={area.title} className="flex flex-col gap-lg">
            <div className="flex items-center gap-sm">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-accent-container text-on-accent-container [&_svg]:size-5">
                <ContentIcon name={area.icon} />
              </span>
              <h3 className="text-h3 text-on-surface">{area.title}</h3>
            </div>
            <ul className="flex flex-col gap-sm border-t border-outline pt-md">
              {area.fields.map((field) => (
                <li key={field} className="flex items-center gap-sm text-body-md text-on-surface">
                  <Check className="size-4 shrink-0 text-accent" strokeWidth={1.75} aria-hidden />
                  {field}
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </ul>
    </Section>
  );
}
