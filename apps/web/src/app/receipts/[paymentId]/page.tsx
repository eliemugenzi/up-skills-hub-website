import { FileX } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { ReceiptView } from '@/components/jobs/receipt-view';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { getSiteContent } from '@/lib/data/content';
import { getReceipt } from '@/lib/data/employer-tasks';
import { employerForPosting } from '@/lib/jobs/posting-access';

type Props = { params: Promise<{ paymentId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ paymentId }, t] = await Promise.all([params, getTranslations('PostJob')]);
  const receipt = z.uuid().safeParse(paymentId).success ? await getReceipt(paymentId) : null;
  return {
    title: receipt
      ? t('meta.receiptTitle', { reference: receipt.payment.reference })
      : t('receipt.notFound'),
    robots: { index: false, follow: false },
  };
}

/**
 * The printable receipt for a posting fee (FR-EMP-04), outside the site
 * frame so it prints cleanly. Only the employer who paid can open it.
 */
export default async function ReceiptPage({ params }: Props) {
  const { paymentId } = await params;
  const user = await employerForPosting(`/receipts/${paymentId}`);
  const receipt =
    user && z.uuid().safeParse(paymentId).success ? await getReceipt(paymentId) : null;
  if (!receipt) {
    const t = await getTranslations('PostJob.receipt');
    return (
      <main className="flex min-h-screen items-center justify-center bg-surface-alt p-lg">
        <EmptyState
          icon={<FileX strokeWidth={1.75} aria-hidden />}
          title={t('notFound')}
          description={t('notFoundText')}
          action={
            <ButtonLink href={user ? '/employer' : '/'} variant="secondary">
              {t('back')}
            </ButtonLink>
          }
        />
      </main>
    );
  }
  const site = await getSiteContent();
  return <ReceiptView receipt={receipt} contact={site.contact} />;
}
