import { getTranslations } from 'next-intl/server';
import { ButtonLink } from '@/components/ui/button';
import { Section, SectionHeader } from '@/components/ui/section';
import { StepSequence } from '@/components/ui/step-sequence';

const STEP_KEYS = ['post', 'apply', 'complete', 'pay'] as const;

/** FR-HOME-05: the four marketplace steps and "Browse Talent". */
export async function MarketplaceSteps() {
  const t = await getTranslations('Home.marketplace');
  const steps = STEP_KEYS.map((key) => ({
    title: t(`steps.${key}.title`),
    text: t(`steps.${key}.text`),
  }));
  return (
    <Section
      tone="alt"
      aria-labelledby="marketplace-title"
      containerClassName="flex flex-col gap-3xl"
    >
      <SectionHeader id="marketplace-title" overline={t('overline')} title={t('title')} />
      <StepSequence steps={steps} />
      <ButtonLink href="/talent" className="self-start">
        {t('browseTalent')}
      </ButtonLink>
    </Section>
  );
}
