import { getTranslations } from 'next-intl/server';
import { Container, Section } from '@/components/ui/section';

/** Placeholder while the course list loads: header band and a grid of card outlines. */
export default async function CoursesLoading() {
  const t = await getTranslations('Courses');
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">{t('loading')}</span>
      <div aria-hidden className="motion-safe:animate-pulse">
        <section className="border-b border-outline bg-surface-alt py-4xl">
          <Container className="flex flex-col gap-xl">
            <div className="h-4 w-32 rounded-sm bg-outline" />
            <div className="flex flex-col gap-sm">
              <div className="h-10 w-64 max-w-full rounded-md bg-outline" />
              <div className="h-6 w-full max-w-prose rounded-md bg-outline" />
            </div>
          </Container>
        </section>
        <Section containerClassName="flex flex-col gap-2xl">
          <div className="h-8 w-full max-w-prose rounded-full bg-surface-alt" />
          <ul className="grid grid-cols-1 gap-xl sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, index) => (
              <li key={index} className="h-96 rounded-lg border border-outline bg-surface-alt" />
            ))}
          </ul>
        </Section>
      </div>
    </div>
  );
}
