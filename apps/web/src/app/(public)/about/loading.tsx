import { getTranslations } from 'next-intl/server';
import { Container } from '@/components/ui/section';

/** Placeholder while the About page loads: title, wide photo and a card row. */
export default async function Loading() {
  const t = await getTranslations('About');
  return (
    <div aria-busy="true" aria-live="polite" className="motion-safe:animate-pulse">
      <p className="sr-only">{t('loading')}</p>
      <div className="bg-surface-alt py-4xl">
        <Container className="flex flex-col gap-md">
          <div className="h-4 w-32 rounded-sm bg-outline" />
          <div className="h-10 w-80 max-w-full rounded-sm bg-outline" />
          <div className="h-5 w-full max-w-prose rounded-sm bg-outline" />
          <div className="mt-xl aspect-video rounded-xl bg-outline" />
        </Container>
      </div>
      <Container className="grid grid-cols-1 gap-xl py-4xl sm:grid-cols-2">
        <div className="h-48 rounded-lg bg-surface-alt" />
        <div className="h-48 rounded-lg bg-surface-alt" />
      </Container>
    </div>
  );
}
