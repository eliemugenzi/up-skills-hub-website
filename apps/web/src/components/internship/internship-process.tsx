import { type SiteContent } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { Section, SectionHeader } from '@/components/ui/section';

/**
 * FR-INT-01 "How our internship works": the Admin-editable steps as a vertical
 * step sequence (DESIGN.md §7: 48px numbered blue circles joined by a dashed
 * line), each step in a card. Hidden when there are no steps.
 */
export async function InternshipProcess({ steps }: { steps: SiteContent['internship']['steps'] }) {
  const t = await getTranslations('Internship.process');
  if (!steps.length) return null;
  return (
    <Section aria-labelledby="process-title" containerClassName="flex flex-col gap-3xl">
      <SectionHeader id="process-title" overline={t('overline')} title={t('title')} />
      <ol className="flex max-w-form-wide flex-col gap-xl">
        {steps.map((step, index) => (
          <li key={step.title} className="relative flex items-start gap-lg sm:gap-xl">
            {index < steps.length - 1 ? (
              <span
                aria-hidden
                className="absolute top-12 -bottom-xl left-6 border-l-2 border-dashed border-outline-strong"
              />
            ) : null}
            <span className="relative z-10 inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-h4 text-on-primary tabular-nums">
              {index + 1}
            </span>
            <div className="flex flex-1 flex-col gap-xs rounded-lg border border-outline bg-surface p-lg">
              <h3 className="text-h4 text-on-surface">{step.title}</h3>
              <p className="text-body-sm text-pretty text-on-surface-variant">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </Section>
  );
}
