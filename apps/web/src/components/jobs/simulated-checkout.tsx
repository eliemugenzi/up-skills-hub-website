'use client';

import { formatRwf, type Payment, PaymentStatus, SimulatedAnswer } from '@up-skills-hub/shared';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { cancelPaymentAction, simulatePaymentAction } from '@/app/(public)/jobs/new/actions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

/**
 * The simulated card checkout's buttons. Pay stands in for a successful card
 * payment on the provider's page (the API sends itself the signed webhook);
 * Cancel ends the attempt and goes back to M6.
 */
export function SimulatedCheckoutActions({
  payment,
  taskId,
}: {
  payment: Payment;
  taskId: string;
}) {
  const t = useTranslations('PostJob.checkout');
  const router = useRouter();
  const [pending, startWork] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const pay = () =>
    startWork(async () => {
      setError(null);
      const result = await simulatePaymentAction(payment.id, SimulatedAnswer.APPROVE);
      if (!result.ok) return setError(result.message);
      router.push(
        result.data.payment.status === PaymentStatus.PAID
          ? `/jobs/new/${taskId}/done`
          : `/jobs/new/${taskId}/pay`,
      );
    });

  const cancel = () =>
    startWork(async () => {
      await cancelPaymentAction(payment.id);
      router.push(`/jobs/new/${taskId}/pay`);
    });

  return (
    <div className="flex flex-col gap-md">
      {error ? <Alert tone="error">{error}</Alert> : null}
      <Button onClick={pay} disabled={pending} fullWidth>
        {t('pay', { amount: formatRwf(payment.amountRwf) })}
      </Button>
      <Button variant="ghost" onClick={cancel} disabled={pending} fullWidth>
        {t('cancel')}
      </Button>
    </div>
  );
}
