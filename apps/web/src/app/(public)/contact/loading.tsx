import { getTranslations } from 'next-intl/server';
import { Container } from '@/components/ui/section';

/** Placeholder while contact details load: title, detail cards and the form card. */
export default async function Loading() {
  const t = await getTranslations('Contact');
  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className="bg-surface-alt py-4xl motion-safe:animate-pulse"
    >
      <p className="sr-only">{t('loading')}</p>
      <Container className="flex flex-col gap-3xl">
        <div className="flex flex-col gap-md">
          <div className="h-4 w-32 rounded-sm bg-outline" />
          <div className="h-10 w-96 max-w-full rounded-sm bg-outline" />
        </div>
        <div className="grid grid-cols-1 gap-2xl lg:grid-cols-12">
          <div className="flex flex-col gap-lg lg:col-span-5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-32 rounded-lg bg-surface" />
            ))}
          </div>
          <div className="h-120 rounded-lg bg-surface lg:col-span-7" />
        </div>
      </Container>
    </div>
  );
}
