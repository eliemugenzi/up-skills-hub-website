'use client';

import { RefreshCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useTransition } from 'react';
import { ErrorReference } from '@/components/errors/error-reference';
import { Button, ButtonLink } from '@/components/ui/button';

/**
 * Shown by the dashboard error.tsx boundaries when a page cannot load,
 * usually because the API is down or answered with an error. The public
 * site and the root use the S5 page (ServerError) instead. "Try again" re-renders the page
 * on the server, so it recovers as soon as the API is back.
 */
export function PageError({
  error,
  reset,
  as: Tag = 'main',
}: {
  error: Error & { digest?: string };
  reset: () => void;
  /** Inside the dashboard frame (which has the <main>), use a div. */
  as?: 'main' | 'div';
}) {
  const t = useTranslations('Errors');
  const router = useRouter();
  const [retrying, startRetry] = useTransition();

  useEffect(() => {
    // The server log has the full error; in production the browser only gets its digest.
    console.error(error);
  }, [error]);

  return (
    <Tag className="mx-auto flex max-w-prose flex-col items-start gap-lg px-lg py-4xl sm:px-xl">
      <h1 className="text-h1-mobile lg:text-h1">{t('panelTitle')}</h1>
      <p className="text-body-lg text-on-surface-variant" role="alert">
        {t('panelBody')}
      </p>
      <ErrorReference digest={error.digest} />
      <div className="flex flex-wrap gap-md">
        <Button
          type="button"
          disabled={retrying}
          onClick={() =>
            startRetry(() => {
              router.refresh();
              reset();
            })
          }
        >
          <RefreshCw className="size-4" strokeWidth={1.75} aria-hidden />
          {t('retry')}
        </Button>
        <ButtonLink href="/" variant="secondary">
          {t('home')}
        </ButtonLink>
      </div>
    </Tag>
  );
}
