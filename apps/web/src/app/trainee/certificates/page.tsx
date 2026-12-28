import { Award } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { CertificateCard } from '@/components/certificates/certificate-card';
import { EmptyState } from '@/components/ui/empty-state';
import { listMyCertificates } from '@/lib/data/my-certificates';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('MyCertificates');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

/**
 * T8 My Certificates (FR-CRT-25, FR-CRT-26, FR-CRT-30): every certificate
 * issued to the signed-in trainee or intern, valid and revoked. The Request
 * certificate button and the Requests tab arrive with requests (PR 5).
 */
export default async function MyCertificatesPage() {
  const [t, { certificates }] = await Promise.all([
    getTranslations('MyCertificates'),
    listMyCertificates(),
  ]);
  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <header className="flex flex-col gap-xs">
        <h1 className="text-h2 text-on-surface">{t('title')}</h1>
        <p className="text-body-md text-on-surface-variant">{t('subtitle')}</p>
      </header>
      {certificates.length ? (
        <ul aria-label={t('listLabel')} className="grid gap-xl lg:grid-cols-2">
          {certificates.map((certificate) => (
            <CertificateCard key={certificate.id} certificate={certificate} />
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={<Award strokeWidth={1.75} aria-hidden />}
          title={t('empty.title')}
          description={t('empty.text')}
        />
      )}
    </div>
  );
}
