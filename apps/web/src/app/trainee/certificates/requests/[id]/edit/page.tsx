import { ArrowLeft, TriangleAlert } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { EDITABLE_STATUSES } from '@/components/certificate-requests/request-format';
import { RequestForm } from '@/components/certificate-requests/request-form';
import { getMyRequest, listMyRequests } from '@/lib/data/certificate-requests';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('CertificateRequests.form');
  return { title: t('editMetaTitle'), robots: { index: false, follow: false } };
}

type Params = Promise<{ id: string }>;

/** FR-CRT-08, FR-CRT-10: edit while Pending Review, or update after changes were requested. */
export default async function EditRequestPage({ params }: { params: Params }) {
  const { id } = await params;
  const [t, request, mine] = await Promise.all([
    getTranslations('CertificateRequests'),
    getMyRequest(id),
    listMyRequests(),
  ]);
  if (!request) notFound();
  if (!EDITABLE_STATUSES.includes(request.status)) redirect(`/trainee/certificates/requests/${id}`);
  const note = request.reviewNote;

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <Link
        href={`/trainee/certificates/requests/${id}`}
        className="inline-flex min-h-11 w-fit items-center gap-xs text-label text-primary hover:underline focus-ring"
      >
        <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
        {t('form.backToRequest')}
      </Link>
      <header className="flex max-w-prose flex-col gap-xs">
        <h1 className="text-h2 text-on-surface">{t('form.title')}</h1>
        <p className="text-body-md text-on-surface-variant">{t('form.editSubtitle')}</p>
      </header>
      {note ? (
        <div
          role="note"
          className="flex max-w-form-wide items-start gap-md rounded-lg border border-warning bg-warning-container p-lg"
        >
          <TriangleAlert
            className="mt-px size-5 shrink-0 text-warning"
            strokeWidth={1.75}
            aria-hidden
          />
          <div className="flex flex-col gap-xs">
            <p className="text-label text-warning">
              {note.by ? t('detail.changesBy', { name: note.by }) : t('detail.changesByReviewer')}
            </p>
            {note.note ? (
              <p className="text-body-sm break-words whitespace-pre-line text-on-surface">
                {note.note}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
      <RequestForm
        memberId={mine.memberId}
        kind={mine.kind}
        fullName={mine.fullName}
        options={[]}
        request={request}
        backHref={`/trainee/certificates/requests/${id}`}
      />
    </div>
  );
}
