import { getTranslations } from 'next-intl/server';
import { Container } from '@/components/ui/section';

/** Placeholder while stories load: header band, one large card and a card grid. */
export default async function Loading() {
  const t = await getTranslations('SuccessStories');
  return (
    <div aria-busy="true" aria-live="polite" className="motion-safe:animate-pulse">
      <p className="sr-only">{t('loading')}</p>
      <div className="border-b border-outline bg-surface-alt pt-4xl pb-2xl">
        <Container className="flex flex-col gap-md">
          <div className="h-4 w-32 rounded-sm bg-outline" />
          <div className="h-10 w-72 max-w-full rounded-sm bg-outline" />
          <div className="h-5 w-full max-w-prose rounded-sm bg-outline" />
        </Container>
      </div>
      <Container className="flex flex-col gap-xl py-4xl">
        <div className="h-80 rounded-xl bg-surface-alt" />
        <div className="grid grid-cols-1 gap-xl sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-48 rounded-lg bg-surface-alt" />
          ))}
        </div>
      </Container>
    </div>
  );
}
