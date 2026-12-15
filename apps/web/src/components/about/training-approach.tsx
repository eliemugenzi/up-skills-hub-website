import { type SiteContent } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { Section, SectionHeader } from '@/components/ui/section';
import { StepSequence } from '@/components/ui/step-sequence';

/** FR-ABT-01 Our Training Approach: the admin-editable steps as a numbered sequence. */
export async function TrainingApproach({
  approach,
}: {
  approach: SiteContent['about']['approach'];
}) {
  const t = await getTranslations('About.approach');
  if (!approach.length) return null;
  return (
    <Section tone="alt" aria-labelledby="approach-title" containerClassName="flex flex-col gap-3xl">
      <SectionHeader id="approach-title" overline={t('overline')} title={t('title')} />
      <StepSequence steps={approach} />
    </Section>
  );
}
