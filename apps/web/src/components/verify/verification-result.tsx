import {
  CERTIFICATE_NUMBER_EXAMPLE,
  type CertificateVerification,
  type CertificateVerificationItem,
  CertificateStatus,
  formatDate,
} from '@up-skills-hub/shared';
import { CircleCheck, CircleX, FileQuestion, Timer, TriangleAlert } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { IconCircle } from '@/components/ui/icon-circle';
import { cn } from '@/lib/cn';
import { VerifyCard } from './verify-card';

const another = (t: Awaited<ReturnType<typeof getTranslations>>) => (
  <ButtonLink href="/verify" variant="ghost">
    {t('another')}
  </ButtonLink>
);

/**
 * S7 results (FR-CRT-39..41, FR-CRT-43). One certificate shows Valid or
 * Revoked; several under one number (decided 28 Dec 2026) show one table
 * each, newest first. Only name, course, issue date and status, plus the
 * revocation date: never the reason, contact details or anything else.
 */
export async function VerificationResult({ result }: { result: CertificateVerification }) {
  const t = await getTranslations('Verify.result');
  const { certificates } = result;

  if (!certificates.length) {
    return (
      <VerifyCard
        icon={
          <IconCircle size="lg" className="bg-warning-container text-warning">
            <FileQuestion strokeWidth={1.75} aria-hidden />
          </IconCircle>
        }
      >
        <h1 className="text-h2-mobile text-on-surface lg:text-h2">{t('notFound')}</h1>
        <p className="text-body-md text-on-surface-variant">
          {t.rich('notFoundText', {
            example: CERTIFICATE_NUMBER_EXAMPLE,
            code: (chunks) => <span className="font-mono text-on-surface">{chunks}</span>,
          })}
        </p>
        <div className="flex flex-col gap-sm sm:flex-row">
          <ButtonLink href="/verify">{t('another')}</ButtonLink>
          <ButtonLink href="/contact" variant="secondary">
            {t('contact')}
          </ButtonLink>
        </div>
      </VerifyCard>
    );
  }

  const single = certificates.length === 1 ? certificates[0]! : null;
  const valid = single?.status === CertificateStatus.VALID;
  return (
    <VerifyCard
      icon={
        single ? (
          <IconCircle
            size="lg"
            className={valid ? undefined : 'bg-error-container text-error'}
            tone={valid ? 'success' : undefined}
          >
            {valid ? (
              <CircleCheck strokeWidth={1.75} aria-hidden />
            ) : (
              <CircleX strokeWidth={1.75} aria-hidden />
            )}
          </IconCircle>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-xs">
        <h1 className="text-h2-mobile text-on-surface lg:text-h2">
          {single ? t(valid ? 'valid' : 'revoked') : t('many', { count: certificates.length })}
        </h1>
        {single ? null : <p className="text-body-md text-on-surface-variant">{t('manyIntro')}</p>}
      </div>
      {single && !valid ? (
        <p className="flex w-full items-start gap-sm rounded-md border border-error bg-error-container p-md text-left text-body-sm text-error">
          <TriangleAlert className="mt-px size-5 shrink-0" strokeWidth={1.75} aria-hidden />
          {t('revokedNote')}
        </p>
      ) : null}
      <div className="flex w-full flex-col gap-md">
        {certificates.map((certificate, index) => (
          <CertificateFacts
            key={`${certificate.programLabel}-${index}`}
            certificate={certificate}
            number={result.number}
            showNumber={Boolean(single)}
          />
        ))}
      </div>
      {single ? null : (
        <p className="text-body-sm text-on-surface-variant">
          {t('number')}: <span className="font-mono text-on-surface">{result.number}</span>
        </p>
      )}
      <p className="text-body-sm text-on-surface-variant">{t('issuedBy')}</p>
      {another(t)}
    </VerifyCard>
  );
}

async function CertificateFacts({
  certificate,
  number,
  showNumber,
}: {
  certificate: CertificateVerificationItem;
  number: string;
  showNumber: boolean;
}) {
  const t = await getTranslations('Verify.result');
  const valid = certificate.status === CertificateStatus.VALID;
  const rows: [string, React.ReactNode][] = [
    [t('studentName'), certificate.recipientName],
    [t('course'), certificate.programLabel],
    [t('issueDate'), formatDate(certificate.issueDate)],
    [
      t('status'),
      <Badge key="status" tone={valid ? 'success' : 'error'} className="gap-xs">
        {valid ? (
          <CircleCheck className="size-4" strokeWidth={1.75} aria-hidden />
        ) : (
          <CircleX className="size-4" strokeWidth={1.75} aria-hidden />
        )}
        {t(`statuses.${certificate.status}`)}
      </Badge>,
    ],
    ...(certificate.revokedAt
      ? ([[t('revokedOn'), formatDate(certificate.revokedAt)]] as [string, string][])
      : []),
    ...(showNumber
      ? ([
          [
            t('number'),
            <span key="n" className="font-mono">
              {number}
            </span>,
          ],
        ] as [string, React.ReactNode][])
      : []),
  ];
  return (
    <dl
      className={cn(
        'w-full divide-y divide-outline overflow-hidden rounded-md border text-left text-body-sm',
        valid ? 'border-outline' : 'border-error/40',
      )}
    >
      {rows.map(([label, value]) => (
        <div
          key={label}
          className="flex flex-col gap-xs px-lg py-md sm:flex-row sm:items-center sm:justify-between sm:gap-lg"
        >
          <dt className="text-on-surface-variant">{label}</dt>
          <dd className="font-semibold break-words text-on-surface sm:text-right">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Rate limit or API failure: say so plainly, with the way back. */
export async function VerificationProblem({ kind }: { kind: 'tooMany' | 'failed' }) {
  const t = await getTranslations('Verify.result');
  return (
    <VerifyCard
      icon={
        <IconCircle size="lg" className="bg-warning-container text-warning">
          {kind === 'tooMany' ? (
            <Timer strokeWidth={1.75} aria-hidden />
          ) : (
            <TriangleAlert strokeWidth={1.75} aria-hidden />
          )}
        </IconCircle>
      }
    >
      <h1 className="text-h2-mobile text-on-surface lg:text-h2">{t(kind)}</h1>
      <p className="text-body-md text-on-surface-variant">{t(`${kind}Text`)}</p>
      {another(t)}
    </VerifyCard>
  );
}
