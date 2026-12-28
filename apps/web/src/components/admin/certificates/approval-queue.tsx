import { type CertificateRequestQueueItem, formatDate } from '@up-skills-hub/shared';
import { CircleAlert } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { waited } from '@/components/certificate-requests/request-format';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/cn';

/** AD15 "Ready for issuance" list (FR-CRT-13, FR-CRT-17): oldest first, the open one marked. */
export async function ApprovalQueue({
  requests,
  selectedId,
}: {
  requests: CertificateRequestQueueItem[];
  selectedId: string | null;
}) {
  const t = await getTranslations('AdminCertificates.queue');
  return (
    <section
      aria-labelledby="queue-list"
      className="flex flex-col overflow-hidden rounded-lg border border-outline bg-surface"
    >
      <div className="flex items-center justify-between gap-md border-b border-outline px-lg py-md">
        <h2 id="queue-list" className="text-label text-on-surface">
          {t('ready')}
        </h2>
        <span className="text-caption text-on-surface-variant">
          {t('count', { count: requests.length })}
        </span>
      </div>
      <ul className="flex flex-col divide-y divide-outline">
        {requests.map((request) => {
          const selected = request.id === selectedId;
          const { days, overdue } = waited(request.statusChangedAt);
          const approved = request.status === 'PENDING_APPROVAL';
          return (
            <li key={request.id}>
              <Link
                href={`/admin/certificates?tab=queue&request=${request.id}`}
                aria-current={selected ? 'true' : undefined}
                className={cn(
                  'flex flex-col gap-xs border-l-4 px-lg py-md hover:bg-surface-alt focus-ring',
                  selected ? 'border-primary bg-primary-container/40' : 'border-transparent',
                )}
              >
                <span className="flex flex-wrap items-center justify-between gap-sm">
                  <span className="text-label text-on-surface">{request.fullName}</span>
                  <Badge tone={approved ? 'success' : 'info'}>
                    {approved ? t('trainerApproved') : t('needsReview')}
                  </Badge>
                </span>
                <span className="text-caption text-on-surface-variant">{request.programLabel}</span>
                <span className="flex flex-wrap items-center gap-xs text-caption text-on-surface-variant">
                  {approved && request.trainer
                    ? t('approvedBy', {
                        name: request.trainer.name,
                        date: formatDate(request.statusChangedAt),
                      })
                    : t('submitted', { date: formatDate(request.submittedAt) })}
                  {overdue ? (
                    <span className="inline-flex items-center gap-xs text-warning">
                      <CircleAlert className="size-4" strokeWidth={1.75} aria-hidden />
                      {t('overdue', { count: days })}
                    </span>
                  ) : null}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
