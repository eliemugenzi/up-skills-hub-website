import { CertificateStatus, formatDate } from '@up-skills-hub/shared';
import { Download, ExternalLink, TriangleAlert } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { CertificateStatusBadge } from '@/components/certificates/certificate-card';
import { pdfHref, previewHref, programName } from '@/components/certificates/certificate-format';
import { CertificateFrame } from '@/components/certificates/certificate-frame';
import { CopyNumber } from '@/components/certificates/copy-number';
import { ShareCertificate } from '@/components/certificates/share-certificate';
import { Breadcrumb } from '@/components/ui/breadcrumb';
import { buttonVariants } from '@/components/ui/button';
import { getMyCertificate } from '@/lib/data/my-certificates';

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const [t, detail] = await Promise.all([
    getTranslations('MyCertificates'),
    getMyCertificate((await params).id),
  ]);
  return {
    title: detail
      ? t('details.title', { program: programName(detail.certificate.programLabel) })
      : t('metaTitle'),
    robots: { index: false, follow: false },
  };
}

/**
 * T10 certificate details (FR-CRT-27..30): the full-size certificate, its
 * details and QR code, Download PDF, Share and Verify. Revoked: greyed out
 * with the date and reason, and no download or share.
 */
export default async function CertificateDetailsPage({ params }: { params: Params }) {
  const { id } = await params;
  const [t, detail] = await Promise.all([getTranslations('MyCertificates'), getMyCertificate(id)]);
  if (!detail) notFound();
  const { certificate, qrSvg } = detail;
  const program = programName(certificate.programLabel);
  const revoked = certificate.status === CertificateStatus.REVOKED;

  const facts: [string, React.ReactNode][] = [
    [t('details.studentName'), certificate.recipientName],
    [t('details.course'), certificate.programLabel],
    [
      t('details.number'),
      <span key="number" className="flex items-center justify-between gap-sm">
        <span className="rounded-sm border border-outline bg-surface-alt px-sm py-xs font-mono text-body-sm break-all">
          {certificate.number}
        </span>
        <CopyNumber number={certificate.number} />
      </span>,
    ],
    [t('details.issueDate'), formatDate(certificate.issueDate)],
    [
      t('details.dates'),
      t('details.dateRange', {
        start: formatDate(certificate.startDate),
        end: formatDate(certificate.endDate),
      }),
    ],
  ];

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <header className="flex flex-col gap-sm">
        <Breadcrumb
          label={t('details.breadcrumbLabel')}
          items={[
            { label: t('details.breadcrumb'), href: '/trainee/certificates' },
            { label: program },
          ]}
        />
        <h1 className="text-h2 text-on-surface">{t('details.title', { program })}</h1>
      </header>
      <div className="grid items-start gap-xl lg:grid-cols-12">
        <div className="rounded-lg border border-outline bg-surface p-md sm:p-lg lg:col-span-8">
          <CertificateFrame
            src={previewHref(certificate)}
            title={t('previewTitle', { program })}
            revoked={revoked}
            revokedLabel={t('revokedStamp')}
          />
        </div>
        <aside
          aria-labelledby="certificate-details"
          className="flex flex-col gap-lg rounded-lg border border-outline bg-surface p-lg lg:col-span-4"
        >
          <div className="flex items-center justify-between gap-md border-b border-outline pb-md">
            <h2 id="certificate-details" className="text-h4 text-on-surface">
              {t('details.heading')}
            </h2>
            <CertificateStatusBadge status={certificate.status} />
          </div>
          {revoked ? (
            <p className="flex items-start gap-sm rounded-md border border-error/40 bg-error-container p-md text-body-sm text-error">
              <TriangleAlert className="mt-px size-5 shrink-0" strokeWidth={1.75} aria-hidden />
              <span>
                {certificate.revokedAt
                  ? t('revokedOn', { date: formatDate(certificate.revokedAt) })
                  : null}{' '}
                {certificate.revokeReason ? `${certificate.revokeReason} ` : null}
                {t('revokedHelp')}
              </span>
            </p>
          ) : null}
          <dl className="flex flex-col gap-md">
            {facts.map(([label, value]) => (
              <div key={label} className="flex flex-col gap-xs">
                <dt className="text-overline text-on-surface-variant uppercase">{label}</dt>
                <dd className="text-body-md text-on-surface">{value}</dd>
              </div>
            ))}
          </dl>
          <figure className="flex flex-col items-center gap-sm rounded-md border border-outline bg-surface-alt p-lg">
            <div
              role="img"
              aria-label={t('details.qrLabel')}
              className="size-36 rounded-sm border border-outline bg-surface p-sm [&_svg]:size-full"
              // The API draws this SVG with the qrcode library from the certificate's own link.
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
            <figcaption className="text-caption text-on-surface-variant">
              {t('details.qr')}
            </figcaption>
          </figure>
          <div className="flex flex-col gap-sm border-t border-outline pt-lg">
            {revoked ? (
              <p className="text-caption text-on-surface-variant">{t('actions.revokedHint')}</p>
            ) : (
              <a
                href={pdfHref(certificate)}
                download
                aria-label={t('actions.downloadLabel', { program })}
                className={buttonVariants({ className: 'w-full' })}
              >
                <Download className="size-5" strokeWidth={1.75} aria-hidden />
                {t('actions.downloadPdf')}
              </a>
            )}
            <ShareCertificate certificate={certificate} variant="secondary" block />
            <a
              href={certificate.verifyUrl}
              target="_blank"
              rel="noopener"
              aria-label={t('actions.verifyLabel', { program })}
              className={buttonVariants({ variant: 'ghost', className: 'w-full' })}
            >
              <ExternalLink className="size-4" strokeWidth={1.75} aria-hidden />
              {t('actions.verify')}
            </a>
          </div>
        </aside>
      </div>
    </div>
  );
}
