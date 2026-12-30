'use client';

import { formatPhone } from '@up-skills-hub/shared';
import { MessageCircle, RotateCw } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState, useTransition } from 'react';
import { Logo } from '@/components/brand/logo';
import { buttonVariants } from '@/components/ui/button';
import { api } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { telHref, whatsappHref } from '@/lib/contact';
import { ErrorReference } from './error-reference';
import { BrokenPlug } from './illustrations';

type Contact = { phone: string; whatsapp: string | null; address: string };

/**
 * The admin's contact details for "Still stuck?", read in the browser
 * because error pages are client components. Nothing shows if the API is
 * down too.
 */
function useContact(): Contact | null {
  const [contact, setContact] = useState<Contact | null>(null);
  useEffect(() => {
    let active = true;
    api
      .GET('/api/site-content')
      .then(({ data }) => {
        if (active && data) setContact(data.content.contact);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  return contact;
}

/**
 * S5 500 page: shown by the root and public error boundaries when a page
 * fails on the server, usually because the API is down. "Try again"
 * re-renders the page on the server, so it recovers as soon as the API is
 * back. `fullPage` adds the export's own header and footer, for the root
 * boundary, which has no site header around it.
 */
export function ServerError({
  error,
  reset,
  fullPage = false,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  fullPage?: boolean;
}) {
  const t = useTranslations('Errors');
  const router = useRouter();
  const [retrying, startRetry] = useTransition();
  const contact = useContact();
  // WhatsApp when the admin set a number for it, otherwise a call.
  const help = contact?.whatsapp
    ? { label: t('stuckWhatsapp'), number: contact.whatsapp, href: whatsappHref(contact.whatsapp) }
    : contact?.phone
      ? { label: t('stuckCall'), number: formatPhone(contact.phone), href: telHref(contact.phone) }
      : null;

  useEffect(() => {
    // The server log has the full error; in production the browser only gets its digest.
    console.error(error);
  }, [error]);

  const body = (
    <div className="mx-auto flex w-full max-w-form flex-col items-center px-lg py-3xl text-center sm:px-xl">
      <BrokenPlug className="mb-xl h-44 w-56" />
      <h1 className="mb-sm text-h1-mobile text-balance text-on-surface-inverse lg:text-h1">
        {t('title')}
      </h1>
      <p className="mb-xl text-body-lg text-on-surface-inverse/80" role="alert">
        {error.digest ? t('bodyWithReference') : t('body')}
      </p>
      <div className="mb-2xl">
        <ErrorReference digest={error.digest} tone="dark" />
      </div>
      <div className="mb-2xl flex flex-wrap items-center justify-center gap-md">
        <button
          type="button"
          disabled={retrying}
          className={buttonVariants({ className: 'focus-ring-on-dark' })}
          onClick={() =>
            startRetry(() => {
              router.refresh();
              reset();
            })
          }
        >
          <RotateCw className="size-4" strokeWidth={1.75} aria-hidden />
          {t('retry')}
        </button>
        <Link
          href="/"
          className={cn(
            buttonVariants({ variant: 'secondary' }),
            'border-on-surface-inverse/35 bg-transparent text-on-surface-inverse hover:bg-on-surface-inverse/10 focus-ring-on-dark',
          )}
        >
          {t('home')}
        </Link>
      </div>
      {help && (
        <p className="inline-flex flex-wrap items-center justify-center gap-sm rounded-lg border border-on-surface-inverse/15 bg-on-surface-inverse/10 px-lg py-sm text-body-sm text-on-surface-inverse/90">
          <MessageCircle
            className="size-4 shrink-0 text-accent-on-dark"
            strokeWidth={1.75}
            aria-hidden
          />
          {help.label}
          <a
            href={help.href}
            {...(contact?.whatsapp ? { target: '_blank', rel: 'noreferrer' } : {})}
            className="rounded-sm text-label text-accent-on-dark underline underline-offset-4 tabular-nums hover:text-on-surface-inverse focus-ring-on-dark"
          >
            {help.number}
          </a>
        </p>
      )}
    </div>
  );

  if (!fullPage) {
    return <div className="bg-surface-inverse py-2xl">{body}</div>;
  }

  return (
    <div className="flex min-h-screen flex-col bg-surface-inverse">
      <header className="mx-auto flex w-full max-w-content items-center justify-between px-lg py-xl sm:px-xl">
        <Link href="/" className="rounded-md focus-ring-on-dark">
          <Logo tone="inverse" />
        </Link>
        <span className="text-caption tracking-wide text-accent-on-dark">{t('status')}</span>
      </header>
      <main id="main" className="flex flex-1 items-center">
        {body}
      </main>
      <footer className="mx-auto w-full max-w-content px-lg sm:px-xl">
        <div className="flex flex-wrap justify-between gap-sm border-t border-on-surface-inverse/15 py-lg text-caption text-on-surface-inverse/70">
          <span>{t('footer')}</span>
          {contact?.address && <span>{contact.address}</span>}
        </div>
      </footer>
    </div>
  );
}
