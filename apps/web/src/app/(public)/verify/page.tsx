import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { VerifyCard } from '@/components/verify/verify-card';
import { VerifyForm } from '@/components/verify/verify-form';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Verify.meta');
  return { title: t('title'), description: t('description') };
}

/** S7 /verify (FR-CRT-38): public, no sign-in; type the number or scan the QR code. */
export default async function VerifyPage() {
  const t = await getTranslations('Verify');
  return (
    <VerifyCard>
      <div className="flex flex-col gap-xs">
        <h1 className="text-h2-mobile text-on-surface lg:text-h1">{t('title')}</h1>
        <p className="text-body-md text-on-surface-variant">{t('intro')}</p>
      </div>
      <VerifyForm />
      <p className="text-caption text-on-surface-variant">{t('free')}</p>
    </VerifyCard>
  );
}
