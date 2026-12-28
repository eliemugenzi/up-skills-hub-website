import { ArrowLeft, Award } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { RequestForm } from '@/components/certificate-requests/request-form';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { listMyRequests } from '@/lib/data/certificate-requests';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('CertificateRequests.form');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

/** T9 Request your certificate (FR-CRT-01..07): only for completed programs without one. */
export default async function RequestCertificatePage() {
  const [t, mine] = await Promise.all([getTranslations('CertificateRequests'), listMyRequests()]);
  const intern = mine.kind === 'INTERN';
  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <Link
        href="/trainee/certificates"
        className="inline-flex min-h-11 w-fit items-center gap-xs text-label text-primary hover:underline focus-ring"
      >
        <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
        {t('form.back')}
      </Link>
      <header className="flex max-w-prose flex-col gap-xs">
        <h1 className="text-h2 text-on-surface">{t('form.title')}</h1>
        <p className="text-body-md text-on-surface-variant">
          {intern ? t('form.subtitleIntern') : t('form.subtitle')}
        </p>
      </header>
      {mine.options.length ? (
        <RequestForm
          memberId={mine.memberId}
          kind={mine.kind}
          fullName={mine.fullName}
          options={mine.options}
          backHref="/trainee/certificates"
        />
      ) : (
        <EmptyState
          icon={<Award strokeWidth={1.75} aria-hidden />}
          title={t('form.noOptionsTitle')}
          description={t('noOptions')}
          action={
            <ButtonLink href="/trainee/certificates?tab=requests" variant="secondary">
              {t('tabs.requests')}
            </ButtonLink>
          }
        />
      )}
    </div>
  );
}
