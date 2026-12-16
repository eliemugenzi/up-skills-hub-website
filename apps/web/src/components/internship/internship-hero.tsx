import { type SiteContent } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { ButtonLink } from '@/components/ui/button';
import { Media } from '@/components/ui/media';
import { Section } from '@/components/ui/section';

/** P5 hero: page title, the editable intro line, "Apply for Internship" and a photo. */
export async function InternshipHero({ internship }: { internship: SiteContent['internship'] }) {
  const t = await getTranslations('Internship.hero');
  return (
    <Section>
      <div className="grid grid-cols-1 items-center gap-3xl lg:grid-cols-12">
        <div className="flex flex-col gap-xl lg:col-span-6">
          <p className="text-overline text-accent uppercase">{t('overline')}</p>
          <h1 className="text-h1-mobile text-balance text-on-surface lg:text-h1">{t('title')}</h1>
          <p className="max-w-prose text-body-lg text-pretty text-on-surface-variant">
            {internship.intro}
          </p>
          <ButtonLink href="/register?track=internship" className="self-start">
            {t('apply')}
          </ButtonLink>
        </div>
        <Media
          src={internship.imageUrl}
          alt={internship.imageAlt}
          priority
          className="lg:col-span-6"
        />
      </div>
    </Section>
  );
}
