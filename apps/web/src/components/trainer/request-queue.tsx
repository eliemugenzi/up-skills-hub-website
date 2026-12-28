import { type CertificateRequestQueueItem, formatDate } from '@up-skills-hub/shared';
import { CircleAlert, FileText } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { KIND_TONES } from '@/components/admin/trainees/trainee-format';
import { MemberId } from '@/components/admin/trainees/trainee-table';
import { RequestStatusBadge, waited } from '@/components/certificate-requests/request-format';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';

/**
 * TR1 pending requests and the Reviewed list (FR-CRT-11, 17, 46): a table on
 * desktop, cards on phones. Waits over 5 working days are highlighted.
 */
export async function RequestQueue({
  requests,
  label,
  mode,
}: {
  requests: CertificateRequestQueueItem[];
  label: string;
  mode: 'pending' | 'reviewed';
}) {
  const [t, kinds, actions] = await Promise.all([
    getTranslations('TrainerRequests'),
    getTranslations('CertificateRequests.kinds'),
    getTranslations('CertificateRequests.actions'),
  ]);
  const dates = (r: CertificateRequestQueueItem) =>
    `${formatDate(r.startDate)} – ${formatDate(r.endDate)}`;
  const wait = (r: CertificateRequestQueueItem) => {
    const { days, overdue } = waited(r.statusChangedAt);
    return overdue ? (
      <span className="inline-flex items-center gap-xs rounded-full bg-warning-container px-sm py-0.5 text-caption whitespace-nowrap text-warning">
        <CircleAlert className="size-4" strokeWidth={1.75} aria-hidden />
        {t('overdue', { count: days })}
      </span>
    ) : (
      <span className="whitespace-nowrap">{t('waited', { count: days })}</span>
    );
  };
  const docs = (r: CertificateRequestQueueItem) =>
    r.documentCount ? (
      <span className="inline-flex items-center gap-xs text-primary">
        <FileText className="size-4" strokeWidth={1.75} aria-hidden />
        {t('documents', { count: r.documentCount })}
      </span>
    ) : (
      <span className="text-on-surface-variant">{t('documents', { count: 0 })}</span>
    );
  const decision = (r: CertificateRequestQueueItem) =>
    r.decision ? (
      <span className="flex flex-col">
        {actions(r.decision.action)}
        <span className="text-caption text-on-surface-variant">{formatDate(r.decision.at)}</span>
      </span>
    ) : null;
  const action = (r: CertificateRequestQueueItem) => (
    <Link
      href={`/trainer/requests/${r.id}`}
      aria-label={t('reviewLabel', { name: r.fullName })}
      className={buttonVariants({
        variant: mode === 'pending' ? 'primary' : 'secondary',
        size: 'compact',
      })}
    >
      {mode === 'pending' ? t('review') : t('open')}
    </Link>
  );
  const person = (r: CertificateRequestQueueItem) => (
    <span className="flex items-center gap-md">
      <Avatar name={r.fullName} src={r.photoUrl} size="sm" />
      <span className="flex min-w-0 flex-col gap-xs">
        <span className="text-label text-on-surface">{r.fullName}</span>
        <MemberId value={r.memberId} className="w-fit" />
      </span>
    </span>
  );

  return (
    <>
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full text-left text-body-sm">
          <caption className="sr-only">{label}</caption>
          <thead className="border-b border-outline text-overline text-on-surface-variant uppercase">
            <tr>
              <th scope="col" className="px-lg py-md">
                {t('columns.person')}
              </th>
              <th scope="col" className="px-lg py-md">
                {t('columns.kind')}
              </th>
              <th scope="col" className="px-lg py-md">
                {t('columns.program')}
              </th>
              <th scope="col" className="px-lg py-md">
                {t('columns.dates')}
              </th>
              {mode === 'pending' ? (
                <>
                  <th scope="col" className="px-lg py-md">
                    {t('columns.submitted')}
                  </th>
                  <th scope="col" className="px-lg py-md">
                    {t('columns.docs')}
                  </th>
                </>
              ) : (
                <>
                  <th scope="col" className="px-lg py-md">
                    {t('columns.decision')}
                  </th>
                  <th scope="col" className="px-lg py-md">
                    {t('columns.status')}
                  </th>
                </>
              )}
              <th scope="col" className="px-lg py-md text-right">
                {t('columns.action')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline">
            {requests.map((r) => (
              <tr key={r.id} className="align-middle">
                <td className="px-lg py-md">{person(r)}</td>
                <td className="px-lg py-md">
                  <Badge tone={KIND_TONES[r.kind]}>{kinds(r.kind)}</Badge>
                </td>
                <td className="px-lg py-md text-on-surface">{r.programLabel}</td>
                <td className="px-lg py-md whitespace-nowrap text-on-surface">{dates(r)}</td>
                {mode === 'pending' ? (
                  <>
                    <td className="px-lg py-md text-on-surface-variant">{wait(r)}</td>
                    <td className="px-lg py-md">{docs(r)}</td>
                  </>
                ) : (
                  <>
                    <td className="px-lg py-md text-on-surface">{decision(r)}</td>
                    <td className="px-lg py-md">
                      <RequestStatusBadge status={r.status} />
                    </td>
                  </>
                )}
                <td className="px-lg py-md text-right">{action(r)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul aria-label={label} className="flex flex-col divide-y divide-outline lg:hidden">
        {requests.map((r) => (
          <li key={r.id} className="flex flex-col gap-sm p-lg">
            <div className="flex items-start justify-between gap-md">
              {person(r)}
              <Badge tone={KIND_TONES[r.kind]}>{kinds(r.kind)}</Badge>
            </div>
            <p className="text-body-sm text-on-surface">{r.programLabel}</p>
            <p className="text-caption text-on-surface-variant">{dates(r)}</p>
            <div className="flex flex-wrap items-center gap-md text-caption text-on-surface-variant">
              {mode === 'pending' ? (
                <>
                  {wait(r)}
                  {docs(r)}
                </>
              ) : (
                <>
                  {decision(r)}
                  <RequestStatusBadge status={r.status} />
                </>
              )}
            </div>
            <div>{action(r)}</div>
          </li>
        ))}
      </ul>
    </>
  );
}
