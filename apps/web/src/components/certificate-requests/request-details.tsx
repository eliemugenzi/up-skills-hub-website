import { type CertificateRequest, formatDate } from '@up-skills-hub/shared';
import { BookOpen, ExternalLink, FileText, Link2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { formatFileSize } from '@/components/ui/file-upload';

/**
 * What the person sent (FR-CRT-04, FR-CRT-05, FR-CRT-11): project,
 * accomplishments, links and documents. Shared by the holder's request page,
 * the trainer's review and the admin approval queue.
 */
export function RequestDetails({ request }: { request: CertificateRequest }) {
  const t = useTranslations('TrainerRequests.detail');
  const links = [request.projectLink, request.liveLink].filter((link): link is string =>
    Boolean(link),
  );
  return (
    <div className="flex flex-col gap-lg">
      <div className="flex flex-col gap-xs">
        <h3 className="text-label text-on-surface-variant">{t('projectName')}</h3>
        <p className="text-h4 break-words text-on-surface">{request.projectName}</p>
      </div>
      <div className="flex flex-col gap-xs">
        <h3 className="text-label text-on-surface-variant">{t('projectDescription')}</h3>
        <p className="text-body-md break-words whitespace-pre-line text-on-surface">
          {request.projectDescription}
        </p>
      </div>
      <div className="flex flex-col gap-xs">
        <h3 className="text-label text-on-surface-variant">{t('accomplishments')}</h3>
        <p className="text-body-md break-words whitespace-pre-line text-on-surface">
          {request.accomplishments}
        </p>
      </div>
      <div className="flex flex-col gap-sm">
        <h3 className="text-label text-on-surface-variant">{t('links')}</h3>
        {links.length ? (
          <ul className="flex flex-wrap gap-sm">
            {links.map((link, index) => (
              <li key={link} className="min-w-0 max-w-full">
                <a
                  href={link}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="inline-flex min-h-11 max-w-full items-center gap-xs rounded-md border border-outline bg-surface-alt px-md font-mono text-caption text-primary hover:underline focus-ring"
                >
                  {index === 0 && request.projectLink ? (
                    <Link2 className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
                  ) : (
                    <ExternalLink className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
                  )}
                  <span className="truncate">{link.replace(/^https?:\/\//, '')}</span>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-body-sm text-on-surface-variant">{t('noLinks')}</p>
        )}
      </div>
      {request.documents.length ? (
        <div className="flex flex-col gap-sm">
          <h3 className="text-label text-on-surface-variant">{t('documents')}</h3>
          <ul className="grid gap-md sm:grid-cols-2">
            {request.documents.map((doc) => {
              const Icon = doc.kind === 'LOGBOOK' ? BookOpen : FileText;
              return (
                <li
                  key={doc.kind}
                  className="flex items-center gap-md rounded-lg border border-outline bg-surface p-md"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary-container text-on-primary-container">
                    <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-label text-on-surface">{doc.name}</span>
                    <span className="text-caption text-on-surface-variant">
                      {t('uploaded', {
                        size: formatFileSize(doc.size),
                        date: formatDate(doc.uploadedAt),
                      })}
                    </span>
                  </span>
                  <a
                    href={doc.url}
                    target="_blank"
                    rel="noopener"
                    className="inline-flex min-h-11 shrink-0 items-center rounded-md border border-outline px-md text-label text-on-surface hover:border-outline-strong focus-ring"
                    aria-label={`${t('preview')} ${doc.name}`}
                  >
                    {t('preview')}
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
