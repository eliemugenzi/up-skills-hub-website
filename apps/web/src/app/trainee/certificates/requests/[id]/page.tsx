import { formatDate } from '@up-skills-hub/shared';
import { ArrowLeft, CircleCheck, Clock, TriangleAlert } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { CancelRequest } from '@/components/certificate-requests/cancel-request';
import {
  EDITABLE_STATUSES,
  OPEN_STATUSES,
  REQUEST_PILL_CLASSES,
  RequestStatusBadge,
} from '@/components/certificate-requests/request-format';
import { RequestDetails } from '@/components/certificate-requests/request-details';
import { RequestHistory } from '@/components/certificate-requests/request-history';
import { buttonVariants, ButtonLink } from '@/components/ui/button';
import { getMyRequest } from '@/lib/data/certificate-requests';
import { cn } from '@/lib/cn';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('CertificateRequests.detail');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

type Params = Promise<{ id: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * The person's view of a request (FR-CRT-07, 08, 10, 16): the submitted
 * confirmation, the status and the reviewer's note, View / Edit / Cancel,
 * what they sent, and the history (without staff-only notes).
 */
export default async function MyRequestPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const [t, request] = await Promise.all([
    getTranslations('CertificateRequests'),
    getMyRequest(id),
  ]);
  if (!request) notFound();
  const sent = query.sent === '1' && request.status === 'PENDING_REVIEW';
  const updated = query.updated === '1';
  const editable = EDITABLE_STATUSES.includes(request.status);
  const open = OPEN_STATUSES.includes(request.status);
  const note = request.reviewNote;
  const status = t(`statuses.${request.status}`);

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <Link
        href="/trainee/certificates?tab=requests"
        className="inline-flex min-h-11 w-fit items-center gap-xs text-label text-primary hover:underline focus-ring"
      >
        <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
        {t('detail.back')}
      </Link>

      <section
        aria-labelledby="request-title"
        className="flex max-w-form-wide flex-col items-center gap-lg rounded-xl border border-outline bg-surface p-lg text-center sm:p-2xl"
      >
        {sent || updated ? (
          <span className="flex size-16 items-center justify-center rounded-full bg-success-container text-success">
            <CircleCheck className="size-8" strokeWidth={1.75} aria-hidden />
          </span>
        ) : null}
        <div className="flex flex-col gap-sm">
          <h1 id="request-title" className="text-h2-mobile text-on-surface lg:text-h2">
            {sent
              ? t('detail.sentTitle')
              : updated
                ? t('detail.updatedTitle')
                : request.programLabel}
          </h1>
          {sent ? (
            <p className="max-w-prose text-body-md text-on-surface-variant">
              {t('detail.sentText')}
            </p>
          ) : updated ? (
            <p className="text-body-md text-on-surface-variant">{t('detail.updatedText')}</p>
          ) : null}
        </div>
        <p
          role="status"
          className={cn(
            'inline-flex items-center gap-sm rounded-full px-lg py-sm text-label',
            REQUEST_PILL_CLASSES[request.status],
          )}
        >
          <Clock className="size-5" strokeWidth={1.75} aria-hidden />
          {t('detail.status', { status })}
        </p>

        {note ? (
          <div
            role="note"
            className="flex w-full items-start gap-md rounded-lg border border-warning bg-warning-container p-lg text-left"
          >
            <TriangleAlert
              className="mt-px size-5 shrink-0 text-warning"
              strokeWidth={1.75}
              aria-hidden
            />
            <div className="flex flex-col gap-xs">
              <p className="text-label text-warning">
                {note.action === 'REJECTED'
                  ? note.by
                    ? t('detail.rejectedBy', { name: note.by })
                    : t('detail.rejectedByReviewer')
                  : note.by
                    ? t('detail.changesBy', { name: note.by })
                    : t('detail.changesByReviewer')}
              </p>
              {note.note ? (
                <p className="text-body-sm break-words whitespace-pre-line text-on-surface">
                  {note.note}
                </p>
              ) : null}
              {note.action === 'REJECTED' ? (
                <p className="text-caption text-on-surface-variant">{t('detail.rejectedHint')}</p>
              ) : null}
            </div>
          </div>
        ) : null}

        <dl className="grid w-full gap-md rounded-lg border border-outline bg-surface-alt p-lg text-left sm:grid-cols-3">
          <div className="flex flex-col gap-xs">
            <dt className="text-overline text-on-surface-variant uppercase">
              {t('detail.nameOnCertificate')}
            </dt>
            <dd className="text-body-md break-words text-on-surface">{request.recipientName}</dd>
          </div>
          <div className="flex flex-col gap-xs">
            <dt className="text-overline text-on-surface-variant uppercase">
              {t('detail.program')}
            </dt>
            <dd className="text-body-md break-words text-on-surface">{request.programLabel}</dd>
          </div>
          <div className="flex flex-col gap-xs">
            <dt className="text-overline text-on-surface-variant uppercase">
              {t('detail.submitted')}
            </dt>
            <dd className="text-body-md text-on-surface">{formatDate(request.submittedAt)}</dd>
          </div>
        </dl>

        <div className="flex flex-wrap items-center justify-center gap-md">
          {request.status === 'ISSUED' && request.certificateId ? (
            <ButtonLink href={`/trainee/certificates/${request.certificateId}`}>
              {t('detail.viewCertificate')}
            </ButtonLink>
          ) : request.status === 'CHANGES_REQUESTED' ? (
            <ButtonLink href={`/trainee/certificates/requests/${request.id}/edit`}>
              {t('detail.update')}
            </ButtonLink>
          ) : (
            <a href="#request-details" className={buttonVariants()}>
              {t('detail.viewRequest')}
            </a>
          )}
          {editable && request.status === 'PENDING_REVIEW' ? (
            <ButtonLink
              href={`/trainee/certificates/requests/${request.id}/edit`}
              variant="secondary"
            >
              {t('detail.edit')}
            </ButtonLink>
          ) : null}
          {open ? <CancelRequest id={request.id} /> : null}
        </div>
      </section>

      <section
        id="request-details"
        aria-labelledby="request-details-title"
        className="flex max-w-form-wide scroll-mt-xl flex-col gap-lg rounded-xl border border-outline bg-surface p-lg sm:p-xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-md">
          <h2 id="request-details-title" className="text-h4 text-on-surface">
            {t('detail.details')}
          </h2>
          <RequestStatusBadge status={request.status} />
        </div>
        <p className="text-body-sm text-on-surface-variant">
          {t('detail.dates')}: {formatDate(request.startDate)} – {formatDate(request.endDate)}
        </p>
        <RequestDetails request={request} />
      </section>

      <div className="max-w-form-wide">
        <RequestHistory request={request} viewer="HOLDER" />
      </div>
    </div>
  );
}
