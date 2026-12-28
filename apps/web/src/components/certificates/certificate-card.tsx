import { CertificateStatus, formatDate, type MyCertificate } from '@up-skills-hub/shared';
import { CircleCheck, CircleX, Download, Eye, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { pdfHref, previewHref, programName } from './certificate-format';
import { CertificateFrame } from './certificate-frame';
import { ShareCertificate } from './share-certificate';

export async function CertificateStatusBadge({ status }: { status: CertificateStatus }) {
  const t = await getTranslations('MyCertificates');
  const valid = status === CertificateStatus.VALID;
  return (
    <Badge tone={valid ? 'success' : 'error'} className="gap-xs">
      {valid ? (
        <CircleCheck className="size-4" strokeWidth={1.75} aria-hidden />
      ) : (
        <CircleX className="size-4" strokeWidth={1.75} aria-hidden />
      )}
      {t(`statuses.${status}`)}
    </Badge>
  );
}

/**
 * T8 card (FR-CRT-26, FR-CRT-30): a preview of the certificate, its label,
 * number, issue date and status, then View details, Download, Verify and
 * Share. A revoked one keeps its card, with the reason, but can't be
 * downloaded or shared.
 */
export async function CertificateCard({ certificate }: { certificate: MyCertificate }) {
  const t = await getTranslations('MyCertificates');
  const program = programName(certificate.programLabel);
  const revoked = certificate.status === CertificateStatus.REVOKED;
  const detailsHref = `/trainee/certificates/${certificate.id}`;
  const compact = buttonVariants({ variant: 'ghost', size: 'compact' });

  return (
    <li className="flex flex-col overflow-hidden rounded-lg border border-outline bg-surface">
      <Link
        href={detailsHref}
        tabIndex={-1}
        aria-hidden
        className="border-b border-outline bg-surface-alt p-md"
      >
        <CertificateFrame
          src={previewHref(certificate)}
          title={t('previewTitle', { program })}
          revoked={revoked}
          revokedLabel={t('revokedStamp')}
          className="rounded-sm"
        />
      </Link>
      <div className="flex flex-1 flex-col gap-md p-lg">
        <div className="flex items-start justify-between gap-md">
          <h2 className="text-label text-on-surface">{certificate.programLabel}</h2>
          <CertificateStatusBadge status={certificate.status} />
        </div>
        <div className="flex flex-wrap items-center gap-sm text-caption text-on-surface-variant">
          <span className="rounded-sm border border-outline bg-surface-alt px-sm py-xs font-mono text-on-surface">
            {certificate.number}
          </span>
          {t('issued', { date: formatDate(certificate.issueDate) })}
        </div>
        {revoked ? (
          <p className="rounded-md border border-error/40 bg-error-container p-md text-body-sm text-error">
            {certificate.revokedAt
              ? t('revokedOn', { date: formatDate(certificate.revokedAt) })
              : null}{' '}
            {certificate.revokeReason ? `${certificate.revokeReason} ` : null}
            {t('revokedHelp')}
          </p>
        ) : null}
        <div className="mt-auto flex flex-wrap items-center gap-xs border-t border-outline pt-md">
          <Link
            href={detailsHref}
            aria-label={t('actions.detailsLabel', { program })}
            className={buttonVariants({ variant: 'secondary', size: 'compact' })}
          >
            <Eye className="size-4" strokeWidth={1.75} aria-hidden />
            {t('actions.details')}
          </Link>
          {revoked ? null : (
            <a
              href={pdfHref(certificate)}
              download
              aria-label={t('actions.downloadLabel', { program })}
              className={compact}
            >
              <Download className="size-4" strokeWidth={1.75} aria-hidden />
              {t('actions.download')}
            </a>
          )}
          <a
            href={certificate.verifyUrl}
            target="_blank"
            rel="noopener"
            aria-label={t('actions.verifyLabel', { program })}
            className={cn(compact)}
          >
            <ShieldCheck className="size-4" strokeWidth={1.75} aria-hidden />
            {t('actions.verify')}
          </a>
          <ShareCertificate certificate={certificate} />
        </div>
      </div>
    </li>
  );
}
