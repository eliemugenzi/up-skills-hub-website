import { formatDate } from '@up-skills-hub/shared';
import { Award, ClipboardList, Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { CertificateCard } from '@/components/certificates/certificate-card';
import { RequestStatusBadge } from '@/components/certificate-requests/request-format';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkTabs } from '@/components/ui/link-tabs';
import { listMyRequests } from '@/lib/data/certificate-requests';
import { listMyCertificates } from '@/lib/data/my-certificates';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('MyCertificates');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * T8 My Certificates (FR-CRT-25, FR-CRT-26, FR-CRT-30): issued certificates,
 * valid and revoked, and a Requests tab with every request and its status.
 * "Request certificate" opens T9 when a completed program has no
 * certificate or open request yet.
 */
export default async function MyCertificatesPage({ searchParams }: { searchParams: SearchParams }) {
  const tab = (await searchParams).tab === 'requests' ? 'requests' : 'certificates';
  const [t, r, { certificates }, mine] = await Promise.all([
    getTranslations('MyCertificates'),
    getTranslations('CertificateRequests'),
    listMyCertificates(),
    listMyRequests(),
  ]);
  const canRequest = mine.options.length > 0;

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <header className="flex flex-wrap items-start justify-between gap-md">
        <div className="flex max-w-prose flex-col gap-xs">
          <h1 className="text-h2 text-on-surface">{t('title')}</h1>
          <p className="text-body-md text-on-surface-variant">{t('subtitle')}</p>
        </div>
        {canRequest ? (
          <ButtonLink href="/trainee/certificates/request">
            <Plus className="size-5" strokeWidth={1.75} aria-hidden />
            {r('requestButton')}
          </ButtonLink>
        ) : null}
      </header>
      {!canRequest ? (
        <p className="-mt-md max-w-prose text-body-sm text-on-surface-variant">{r('noOptions')}</p>
      ) : null}

      <LinkTabs
        label={r('tabs.label')}
        items={[
          {
            label: r('tabs.certificates'),
            href: '/trainee/certificates',
            active: tab === 'certificates',
            count: certificates.length,
          },
          {
            label: r('tabs.requests'),
            href: '/trainee/certificates?tab=requests',
            active: tab === 'requests',
            count: mine.requests.length,
          },
        ]}
      />

      {tab === 'certificates' ? (
        certificates.length ? (
          <ul aria-label={t('listLabel')} className="grid gap-xl lg:grid-cols-2">
            {certificates.map((certificate) => (
              <CertificateCard key={certificate.id} certificate={certificate} />
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={<Award strokeWidth={1.75} aria-hidden />}
            title={t('empty.title')}
            description={t('empty.text')}
          />
        )
      ) : mine.requests.length ? (
        <ul aria-label={r('list.label')} className="flex flex-col gap-md">
          {mine.requests.map((request) => (
            <li
              key={request.id}
              className="flex flex-col gap-md rounded-lg border border-outline bg-surface p-lg sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 flex-col gap-xs">
                <p className="text-label break-words text-on-surface">{request.programLabel}</p>
                <p className="text-caption text-on-surface-variant">
                  {r('list.submitted', { date: formatDate(request.submittedAt) })}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-md">
                <RequestStatusBadge status={request.status} />
                <Link
                  href={`/trainee/certificates/requests/${request.id}`}
                  className="inline-flex min-h-11 items-center text-label text-primary hover:underline focus-ring"
                >
                  {r('list.view')}
                  <span className="sr-only">: {request.programLabel}</span>
                </Link>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={<ClipboardList strokeWidth={1.75} aria-hidden />}
          title={r('list.emptyTitle')}
          description={r('list.emptyText')}
        />
      )}
    </div>
  );
}
