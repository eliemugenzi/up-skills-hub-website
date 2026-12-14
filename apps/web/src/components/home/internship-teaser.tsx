import { type SiteContent } from '@up-skills-hub/shared';
import { CircleCheck } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { ButtonLink } from '@/components/ui/button';
import { Media } from '@/components/ui/media';
import { Section, SectionHeader } from '@/components/ui/section';

/** FR-HOME-04: internship benefits as a checklist beside a photo, and "Apply for Internship". */
export async function InternshipTeaser({ internship }: { internship: SiteContent['internship'] }) {
  const t = await getTranslations('Home.internship');
  return (
    <Section aria-labelledby="internship-title" className="border-t border-outline">
      <div className="grid grid-cols-1 items-center gap-3xl lg:grid-cols-12">
        <Media src={internship.imageUrl} alt={internship.imageAlt} className="lg:col-span-6" />
        <div className="flex flex-col gap-xl lg:col-span-6">
          <SectionHeader id="internship-title" overline={t('overline')} title={t('title')} />
          <ul className="flex flex-col gap-md">
            {internship.benefits.map((benefit) => (
              <li key={benefit.title} className="flex items-start gap-md">
                <CircleCheck
                  className="mt-0.5 size-5 shrink-0 text-primary"
                  strokeWidth={1.75}
                  aria-hidden
                />
                <span className="text-body-md text-on-surface">{benefit.title}</span>
              </li>
            ))}
          </ul>
          <ButtonLink href="/internship/apply" className="self-start">
            {t('apply')}
          </ButtonLink>
        </div>
      </div>
    </Section>
  );
}
