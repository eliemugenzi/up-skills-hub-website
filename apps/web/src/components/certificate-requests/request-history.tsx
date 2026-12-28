import { type CertificateRequest, formatDate } from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';

/**
 * FR-CRT-16: every step with who and when, and the note. The holder's view
 * already leaves out staff-only notes (the API removes them).
 */
export function RequestHistory({
  request,
  viewer,
}: {
  request: CertificateRequest;
  viewer: 'HOLDER' | 'STAFF';
}) {
  const t = useTranslations('CertificateRequests');
  const staff = useTranslations('TrainerRequests.detail');
  return (
    <section aria-labelledby="request-history" className="flex flex-col gap-md">
      <h2 id="request-history" className="text-h4 text-on-surface">
        {viewer === 'HOLDER' ? t('detail.history') : staff('history')}
      </h2>
      <ol className="flex flex-col gap-md border-l-2 border-outline pl-lg">
        {[...request.history].reverse().map((event, index) => {
          const who =
            event.actorRole === 'HOLDER'
              ? viewer === 'HOLDER'
                ? t('detail.you')
                : request.fullName
              : event.actorName || t('detail.staff');
          return (
            <li key={`${event.at}-${index}`} className="flex flex-col gap-xs">
              <p className="text-label text-on-surface">{t(`actions.${event.action}`)}</p>
              <p className="text-caption text-on-surface-variant">
                {who} · {formatDate(event.at)}
              </p>
              {event.note ? (
                <p className="text-body-sm break-words whitespace-pre-line text-on-surface">
                  {event.note}
                </p>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
