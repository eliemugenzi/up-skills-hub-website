import { formatDate } from '@up-skills-hub/shared';
import { ArrowLeft, TriangleAlert } from 'lucide-react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { KIND_TONES } from '@/components/admin/trainees/trainee-format';
import { EMBLEM_SRC } from '@/components/brand/logo';
import { RequestStatusBadge } from '@/components/certificate-requests/request-format';
import { RequestDetails } from '@/components/certificate-requests/request-details';
import { RequestHistory } from '@/components/certificate-requests/request-history';
import { DecisionPanel } from '@/components/trainer/decision-panel';
import { Badge } from '@/components/ui/badge';
import { trainerRequest } from '@/lib/data/certificate-requests';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('TrainerRequests');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

type Params = Promise<{ id: string }>;

/**
 * TR1 request detail (FR-CRT-11, 12, 16): everything the person sent, a
 * wording preview, and the decision panel while it is pending review.
 */
export default async function TrainerRequestPage({ params }: { params: Params }) {
  const { id } = await params;
  const [t, r, request] = await Promise.all([
    getTranslations('TrainerRequests'),
    getTranslations('CertificateRequests'),
    trainerRequest(id),
  ]);
  if (!request) notFound();
  const pending = request.status === 'PENDING_REVIEW';

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <Link
        href="/trainer/requests"
        className="inline-flex min-h-11 w-fit items-center gap-xs text-label text-primary hover:underline focus-ring"
      >
        <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
        {t('detail.back')}
      </Link>

      <div className="grid gap-xl lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <article className="flex min-w-0 flex-col gap-lg rounded-lg border border-outline bg-surface p-lg sm:p-xl">
          <header className="flex flex-wrap items-start justify-between gap-md border-b border-outline pb-lg">
            <div className="flex min-w-0 flex-col gap-xs">
              <p className="text-caption text-on-surface-variant">
                {t('detail.nameOnCertificate')}
              </p>
              <h1 className="text-h2-mobile break-words text-on-surface lg:text-h2">
                {request.recipientName}
              </h1>
              {request.nameChanged ? (
                <p className="flex items-center gap-xs text-caption text-warning">
                  <TriangleAlert className="size-4" strokeWidth={1.75} aria-hidden />
                  {t('detail.nameChanged', { name: request.fullName })}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-sm">
              <Badge tone={KIND_TONES[request.kind]}>{r(`kinds.${request.kind}`)}</Badge>
              <RequestStatusBadge status={request.status} />
            </div>
          </header>

          <dl className="grid gap-lg border-b border-outline pb-lg sm:grid-cols-2">
            <div className="flex flex-col gap-xs">
              <dt className="text-caption text-on-surface-variant">
                {r(`idLabel.${request.kind}`)}
              </dt>
              <dd className="font-mono text-body-sm break-all text-on-surface">
                {request.memberId}
              </dd>
            </div>
            <div className="flex flex-col gap-xs">
              <dt className="text-caption text-on-surface-variant">{t('detail.program')}</dt>
              <dd className="text-body-md text-on-surface">{request.programLabel}</dd>
            </div>
            <div className="flex flex-col gap-xs">
              <dt className="text-caption text-on-surface-variant">{t('detail.dates')}</dt>
              <dd className="text-body-md text-on-surface">
                {formatDate(request.startDate)} – {formatDate(request.endDate)}
              </dd>
            </div>
            <div className="flex flex-col gap-xs">
              <dt className="text-caption text-on-surface-variant">{r('detail.submitted')}</dt>
              <dd className="text-body-md text-on-surface">{formatDate(request.submittedAt)}</dd>
            </div>
          </dl>

          <RequestDetails request={request} />
        </article>

        <aside className="flex flex-col gap-xl">
          <section
            aria-labelledby="wording-preview"
            className="flex flex-col gap-md rounded-lg border border-outline bg-surface p-lg"
          >
            <div className="flex items-center justify-between gap-md">
              <h2 id="wording-preview" className="text-overline text-on-surface-variant uppercase">
                {t('detail.certificatePreview')}
              </h2>
              <span className="text-caption text-on-surface-variant">{t('detail.draft')}</span>
            </div>
            <div className="flex flex-col items-center gap-sm rounded-md border border-outline bg-surface-alt p-lg text-center">
              <Image
                src={EMBLEM_SRC}
                alt=""
                width={40}
                height={40}
                className="size-10 rounded-full border border-outline object-contain"
              />
              <p className="text-h4 break-words text-on-surface">{request.recipientName}</p>
              <p className="text-caption text-on-surface-variant">{request.programLabel}</p>
              <p className="font-mono text-caption text-on-surface-variant">{request.memberId}</p>
            </div>
          </section>
          {pending ? (
            <DecisionPanel id={request.id} personName={request.fullName} />
          ) : (
            <p className="rounded-lg border border-outline bg-surface p-lg text-body-sm text-on-surface-variant">
              {t('detail.readOnly', { status: r(`statuses.${request.status}`) })}
            </p>
          )}
        </aside>
      </div>

      <div className="max-w-form-wide">
        <RequestHistory request={request} viewer="STAFF" />
      </div>
    </div>
  );
}
