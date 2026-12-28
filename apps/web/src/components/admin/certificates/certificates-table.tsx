import { type Certificate, formatDate } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { Badge } from '@/components/ui/badge';
import { CertificateActions } from './certificate-actions';
import { STATUS_TONES } from './certificate-format';

/** FR-CRT-31: the certificates table on desktop, cards on phones. */
export async function CertificatesTable({ certificates }: { certificates: Certificate[] }) {
  const t = await getTranslations('AdminCertificates');
  const status = (certificate: Certificate) => (
    <div className="flex flex-col items-start gap-xs">
      <Badge tone={STATUS_TONES[certificate.status]}>{t(`statuses.${certificate.status}`)}</Badge>
      {certificate.revokedAt ? (
        <span className="text-caption text-on-surface-variant">
          {t('revokedOn', { date: formatDate(certificate.revokedAt) })}
        </span>
      ) : null}
    </div>
  );

  return (
    <>
      <div className="hidden overflow-x-auto rounded-lg border border-outline bg-surface lg:block">
        <table className="w-full text-left text-body-sm">
          <caption className="sr-only">{t('tableLabel')}</caption>
          <thead className="border-b border-outline text-overline text-on-surface-variant uppercase">
            <tr>
              <th scope="col" className="px-lg py-md">
                {t('columns.number')}
              </th>
              <th scope="col" className="px-lg py-md">
                {t('columns.recipient')}
              </th>
              <th scope="col" className="px-lg py-md">
                {t('columns.program')}
              </th>
              <th scope="col" className="px-lg py-md">
                {t('columns.issueDate')}
              </th>
              <th scope="col" className="px-lg py-md">
                {t('columns.issuedBy')}
              </th>
              <th scope="col" className="px-lg py-md">
                {t('columns.status')}
              </th>
              <th scope="col" className="px-lg py-md text-right">
                {t('columns.actions')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline">
            {certificates.map((certificate) => (
              <tr key={certificate.id} className="align-middle">
                <td className="px-lg py-md font-mono text-caption whitespace-nowrap text-on-surface">
                  {certificate.number}
                </td>
                <td className="px-lg py-md text-on-surface">
                  <span className="flex flex-col">
                    {certificate.recipientName}
                    <span className="text-caption text-on-surface-variant">
                      {t(`kinds.${certificate.kind}`)}
                    </span>
                  </span>
                </td>
                <td className="px-lg py-md text-on-surface">{certificate.programLabel}</td>
                <td className="px-lg py-md whitespace-nowrap text-on-surface">
                  {formatDate(certificate.issueDate)}
                </td>
                <td className="px-lg py-md text-on-surface-variant">
                  {certificate.issuedBy?.name || t('nobody')}
                </td>
                <td className="px-lg py-md">{status(certificate)}</td>
                <td className="px-lg py-md">
                  <CertificateActions certificate={certificate} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul aria-label={t('tableLabel')} className="flex flex-col gap-md lg:hidden">
        {certificates.map((certificate) => (
          <li
            key={certificate.id}
            className="flex flex-col gap-sm rounded-lg border border-outline bg-surface p-lg"
          >
            <div className="flex items-start justify-between gap-md">
              <div className="flex min-w-0 flex-col">
                <span className="text-label text-on-surface">{certificate.recipientName}</span>
                <span className="font-mono text-caption break-all text-on-surface-variant">
                  {certificate.number}
                </span>
              </div>
              {status(certificate)}
            </div>
            <p className="text-body-sm text-on-surface">{certificate.programLabel}</p>
            <p className="text-caption text-on-surface-variant">
              {formatDate(certificate.issueDate)}
              {certificate.issuedBy?.name ? ` · ${certificate.issuedBy.name}` : null}
            </p>
            <CertificateActions certificate={certificate} />
          </li>
        ))}
      </ul>
    </>
  );
}
