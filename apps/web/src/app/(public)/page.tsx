import { getTranslations } from 'next-intl/server';
import { Logo } from '@/components/brand/logo';
import { ApiStatus } from '@/components/layout/api-status';
import { ButtonLink } from '@/components/ui/button';

// The health check must run on every request, not once at build time.
export const dynamic = 'force-dynamic';

const apiUrl = process.env.API_URL ?? 'http://localhost:4000';

/** Placeholder until the phase 2 home page (FR-HOME-01 to 09). */
export default async function HomePage() {
  const t = await getTranslations('Home');

  return (
    <main className="bg-surface-alt">
      <div className="mx-auto flex min-h-screen max-w-content flex-col justify-center gap-8 px-4 py-16 sm:px-6">
        <Logo priority className="h-10 self-start sm:h-12" />
        <section className="flex max-w-prose flex-col gap-4">
          <p className="text-overline text-primary uppercase">{t('overline')}</p>
          <h1 className="text-h1-mobile lg:text-h1">{t('title')}</h1>
          <p className="text-body-lg text-on-surface-variant">{t('intro')}</p>
        </section>
        <div className="flex flex-col gap-6 rounded-card border border-outline bg-surface p-6 sm:flex-row sm:items-center sm:justify-between">
          <ApiStatus />
          {/* The API only serves /docs outside production. */}
          {process.env.NODE_ENV !== 'production' && (
            <ButtonLink href={`${apiUrl}/docs`} variant="secondary" size="compact">
              {t('apiDocs')}
            </ButtonLink>
          )}
        </div>
      </div>
    </main>
  );
}
