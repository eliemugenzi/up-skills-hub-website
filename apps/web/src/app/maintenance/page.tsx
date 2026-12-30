import { formatPhone } from '@up-skills-hub/shared';
import { Check, Mail, MessageCircle, Phone, Sparkles, Wrench } from 'lucide-react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { kigaliTime } from '@/components/admin/registrations/registration-format';
import { Logo } from '@/components/brand/logo';
import { telHref, whatsappHref } from '@/lib/contact';
import { Countdown } from '@/components/maintenance/countdown';
import { getSiteContent } from '@/lib/data/content';
import { maintenanceStatus } from '@/lib/site-status';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Maintenance');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

/**
 * S5 maintenance page: what visitors see while an admin has maintenance mode
 * on (AD11): the expected return with a countdown, what's changing, and how
 * to reach Up Skills Hub meanwhile. Outside maintenance it sends people home.
 */
export default async function MaintenancePage() {
  const [t, maintenance, content] = await Promise.all([
    getTranslations('Maintenance'),
    maintenanceStatus(),
    getSiteContent().catch(() => null),
  ]);
  if (!maintenance.enabled) redirect('/');
  const contact = content?.contact;

  return (
    <div className="flex min-h-screen flex-col bg-surface-alt">
      <header className="mx-auto flex w-full max-w-content items-center justify-between gap-md px-lg py-lg sm:px-xl">
        <Logo priority />
        <span className="inline-flex items-center gap-xs rounded-full bg-secondary-container px-md py-xs text-label text-on-secondary-container">
          <Wrench className="size-4" strokeWidth={1.75} aria-hidden />
          {t('badge')}
        </span>
      </header>

      <main className="mx-auto flex w-full max-w-form flex-1 flex-col items-center justify-center gap-lg px-lg py-2xl text-center sm:px-xl">
        <span className="inline-flex size-20 items-center justify-center rounded-full border-4 border-primary bg-surface-inverse text-accent-on-dark">
          <Sparkles className="size-8" strokeWidth={1.75} aria-hidden />
        </span>
        <h1 className="text-h1-mobile text-on-surface lg:text-h1">{t('title')}</h1>

        <section className="flex w-full flex-col items-center gap-xs rounded-lg border border-outline bg-surface p-xl">
          <h2 className="text-overline text-secondary uppercase">{t('estimated')}</h2>
          <Countdown until={maintenance.until} />
          {maintenance.until ? (
            <p className="text-body-sm text-on-surface-variant">
              {t('around', { time: kigaliTime(maintenance.until) })}
            </p>
          ) : null}
        </section>

        {maintenance.notes.length ? (
          <section className="flex w-full flex-col gap-md rounded-lg border border-outline bg-surface p-lg text-left sm:p-xl">
            <h2 className="text-h4 text-on-surface">{t('changing')}</h2>
            <ul className="flex flex-col gap-sm">
              {maintenance.notes.map((note) => (
                <li
                  key={note}
                  className="flex items-start gap-sm text-body-sm text-on-surface-variant"
                >
                  <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-container text-primary">
                    <Check className="size-3.5" strokeWidth={2.5} aria-hidden />
                  </span>
                  {note}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {contact ? (
          <nav
            aria-label={t('contactLabel')}
            className="flex w-full flex-wrap items-center justify-center gap-x-lg gap-y-sm rounded-lg border border-outline bg-surface px-lg py-md"
          >
            <a
              href={telHref(contact.phone)}
              className="inline-flex min-h-11 items-center gap-xs rounded-sm text-label text-on-surface hover:underline focus-ring"
            >
              <Phone className="size-4 text-primary" strokeWidth={1.75} aria-hidden />
              {formatPhone(contact.phone)}
            </a>
            {contact.whatsapp ? (
              <a
                href={whatsappHref(contact.whatsapp)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-xs rounded-sm text-label text-secondary hover:underline focus-ring"
              >
                <MessageCircle className="size-4" strokeWidth={1.75} aria-hidden />
                {t('whatsapp')}
                <span className="sr-only">{t('newTab')}</span>
              </a>
            ) : null}
            <a
              href={`mailto:${contact.email}`}
              className="inline-flex min-h-11 items-center gap-xs rounded-sm text-label text-on-surface hover:underline focus-ring"
            >
              <Mail className="size-4 text-primary" strokeWidth={1.75} aria-hidden />
              {contact.email}
            </a>
          </nav>
        ) : null}
      </main>

      <footer className="mx-auto flex w-full max-w-content flex-wrap justify-between gap-sm border-t border-outline px-lg py-lg text-caption text-on-surface-variant sm:px-xl">
        <span>{t('copyright', { year: new Date().getFullYear() })}</span>
        {contact ? <span>{contact.address}</span> : null}
      </footer>
    </div>
  );
}
