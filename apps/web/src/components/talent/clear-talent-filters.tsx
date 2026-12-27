'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { useTalentParams } from './use-talent-params';

/** The empty state's "Clear filters" (M1). */
export function ClearTalentFilters() {
  const t = useTranslations('Talent.filters');
  const { clear } = useTalentParams();
  return (
    <Button type="button" variant="secondary" onClick={clear}>
      {t('clear')}
    </Button>
  );
}
