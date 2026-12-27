import { formatRwf, PaymentStatus } from '@up-skills-hub/shared';
import { CreditCard } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Logo } from '@/components/brand/logo';
import { NotEmployerPanel } from '@/components/jobs/post-job-layout';
import { SimulatedCheckoutActions } from '@/components/jobs/simulated-checkout';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Container } from '@/components/ui/section';
import { getCheckout } from '@/lib/data/employer-tasks';
import { employerForPosting } from '@/lib/jobs/posting-access';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('PostJob.meta');
  return { title: t('checkoutTitle'), robots: { index: false, follow: false } };
}

type Props = { params: Promise<{ ref: string }> };

/**
 * Card payments go to the provider's checkout page. No provider is
 * connected, so this page stands in for it: it collects no card details and
 * says so, and Pay approves the simulated payment.
 */
export default async function SimulatedCheckoutPage({ params }: Props) {
  const { ref } = await params;
  const user = await employerForPosting(`/pay/simulated/${ref}`);
  const t = await getTranslations('PostJob');
  const checkout = user && /^[A-Za-z0-9-]{1,80}$/.test(ref) ? await getCheckout(ref) : null;

  return (
    <Container className="flex justify-center py-2xl lg:py-3xl">
      <Card
        as="article"
        className="flex w-full max-w-auth flex-col gap-lg"
        aria-labelledby="checkout-title"
      >
        <div className="flex items-center justify-between gap-md">
          <Logo />
          <Badge tone="info">{t('simulated.badge')}</Badge>
        </div>
        <div className="flex flex-col gap-xs">
          <h1 id="checkout-title" className="flex items-center gap-sm text-h3 text-on-surface">
            <CreditCard className="size-6 text-primary" strokeWidth={1.75} aria-hidden />
            {t('checkout.title')}
          </h1>
          <p className="text-body-sm text-on-surface-variant">{t('checkout.intro')}</p>
        </div>
        {!user ? (
          <NotEmployerPanel />
        ) : !checkout ? (
          <Alert tone="error">{t('checkout.notFound')}</Alert>
        ) : (
          <>
            <dl className="flex flex-col gap-md rounded-md border border-outline bg-surface-alt p-lg text-body-sm">
              <div className="flex flex-col gap-xs">
                <dt className="text-caption text-on-surface-variant">{t('checkout.task')}</dt>
                <dd className="text-label text-on-surface">{checkout.task.title}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-md">
                <dt className="text-on-surface-variant">{t('checkout.reference')}</dt>
                <dd className="text-label text-on-surface tabular-nums">
                  {checkout.payment.reference}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-md border-t border-outline pt-md">
                <dt className="text-h4 text-on-surface">{t('checkout.amount')}</dt>
                <dd className="text-h4 text-on-surface tabular-nums">
                  {formatRwf(checkout.payment.amountRwf)}
                </dd>
              </div>
            </dl>
            {checkout.payment.status === PaymentStatus.PENDING ? (
              <SimulatedCheckoutActions payment={checkout.payment} taskId={checkout.task.id} />
            ) : (
              <>
                <Alert tone="info">
                  {t('checkout.closed', {
                    status: t(`paymentStatuses.${checkout.payment.status}`),
                  })}
                </Alert>
                <ButtonLink href={`/jobs/new/${checkout.task.id}/pay`} variant="secondary">
                  {t('checkout.back')}
                </ButtonLink>
              </>
            )}
          </>
        )}
      </Card>
    </Container>
  );
}
