import { ArrowRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { ButtonLink } from '@/components/ui/button';
import { Section } from '@/components/ui/section';

/**
 * P5 closing band on the dark green surface: the approach as a short step
 * sequence (Learn → Build → … → Grow, DESIGN.md §1), the closing line and
 * "Apply for Internship".
 */
export async function InternshipClosing({ journey }: { journey: string[] }) {
  const t = await getTranslations('Internship.closing');
  return (
    <Section
      tone="inverse"
      aria-labelledby="closing-title"
      containerClassName="flex flex-col items-center gap-xl text-center"
    >
      {journey.length ? (
        <ol
          aria-label={t('journey')}
          className="flex flex-wrap items-center justify-center gap-x-sm gap-y-xs text-label text-accent-on-dark"
        >
          {journey.map((stage, index) => (
            <li key={stage} className="flex items-center gap-sm">
              {index > 0 ? (
                <ArrowRight className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
              ) : null}
              {stage}
            </li>
          ))}
        </ol>
      ) : null}
      <h2
        id="closing-title"
        className="max-w-form-wide text-h2-mobile text-balance text-on-surface-inverse lg:text-h2"
      >
        {t('title')}
      </h2>
      <ButtonLink href="/register?track=internship" surface="dark" className="px-2xl">
        {t('apply')}
      </ButtonLink>
    </Section>
  );
}
