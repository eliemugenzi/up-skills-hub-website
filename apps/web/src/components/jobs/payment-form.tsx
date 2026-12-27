'use client';

import {
  FEE_PAYMENT_METHODS,
  FeePaymentMethod,
  formatRwf,
  type Payment,
  type PaymentFailure,
  PaymentStatus,
  startPaymentSchema,
} from '@up-skills-hub/shared';
import { ArrowLeft, CreditCard } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { cancelPaymentAction, startPaymentAction } from '@/app/(public)/jobs/new/actions';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { RadioCard } from '@/components/ui/checkbox';
import { describedBy, Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PaymentPrompt } from './payment-prompt';

const MARKS: Record<FeePaymentMethod, string | null> = {
  MTN_MOMO: 'MTN',
  AIRTEL_MONEY: 'Airtel',
  CARD: null,
};

/**
 * M6 Pay posting fee (FR-PST-03): pick MTN MoMo, Airtel Money or card and
 * pay. Mobile money opens the (simulated) phone prompt; card goes to the
 * (simulated) checkout page. A failed attempt leaves the task saved, and the
 * employer can try again with any method.
 */
export function PaymentForm({
  taskId,
  feeRwf,
  lastFailure,
  pendingPayment,
}: {
  taskId: string;
  feeRwf: number;
  /** Why the latest attempt failed, shown above the form. */
  lastFailure: PaymentFailure | null;
  /** An attempt still waiting (e.g. after a reload): its prompt opens again. */
  pendingPayment: Payment | null;
}) {
  const t = useTranslations('PostJob');
  const router = useRouter();
  const [method, setMethod] = useState<FeePaymentMethod>(FeePaymentMethod.MTN_MOMO);
  const [phone, setPhone] = useState('');
  const [phoneError, setPhoneError] = useState<string>();
  const [error, setError] = useState<string | null>(null);
  const [failure, setFailure] = useState<PaymentFailure | null>(lastFailure);
  const waitingCard = pendingPayment?.method === FeePaymentMethod.CARD ? pendingPayment : null;
  const [prompt, setPrompt] = useState<Payment | null>(waitingCard ? null : pendingPayment);
  const [openCard, setOpenCard] = useState<Payment | null>(waitingCard);
  const [pending, startPaying] = useTransition();
  const mobile = method !== FeePaymentMethod.CARD;
  const fee = formatRwf(feeRwf);

  const pay = () => {
    const input = { method, phone: mobile ? phone : undefined };
    const parsed = startPaymentSchema.safeParse(input);
    if (!parsed.success) {
      setPhoneError(parsed.error.issues.find((issue) => issue.path[0] === 'phone')?.message);
      return;
    }
    setPhoneError(undefined);
    setError(null);
    startPaying(async () => {
      const result = await startPaymentAction(taskId, parsed.data);
      if (!result.ok) {
        setError(result.message);
        if (result.fieldErrors?.phone) setPhoneError(result.fieldErrors.phone);
        return;
      }
      const { payment, checkoutUrl } = result.data;
      setFailure(null);
      if (checkoutUrl) router.push(checkoutUrl);
      else setPrompt(payment);
    });
  };

  const cancelCard = (payment: Payment) =>
    startPaying(async () => {
      const result = await cancelPaymentAction(payment.id);
      setOpenCard(null);
      if (result.ok) settled(result.data.payment);
      else router.refresh();
    });

  const settled = (payment: Payment) => {
    setPrompt(null);
    if (payment.status === PaymentStatus.PAID) {
      router.push(`/jobs/new/${taskId}/done`);
      router.refresh();
    } else {
      setFailure(payment.failure);
    }
  };

  return (
    <Card as="article" className="flex flex-col gap-xl" aria-labelledby="pay-title">
      <header className="flex flex-col gap-sm border-b border-outline pb-lg sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-xs">
          <h2 id="pay-title" className="text-h3 text-on-surface">
            {t('pay.title')}
          </h2>
          <p className="text-body-sm text-on-surface-variant">{t('pay.intro', { fee })}</p>
        </div>
        <Link
          href={`/jobs/new/${taskId}`}
          className="inline-flex min-h-11 items-center gap-xs self-start rounded-md px-sm text-label text-primary hover:bg-primary-container focus-ring"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
          {t('pay.edit')}
        </Link>
      </header>

      {failure ? <Alert tone="error">{t(`pay.failed.${failure}`)}</Alert> : null}
      {error ? <Alert tone="error">{error}</Alert> : null}
      {openCard ? (
        <Alert tone="info" title={t('pay.cardOpen')}>
          <Button
            variant="ghost"
            size="compact"
            onClick={() => cancelCard(openCard)}
            disabled={pending}
            className="mt-sm"
          >
            {t('pay.cardCancel')}
          </Button>
        </Alert>
      ) : null}

      <fieldset className="flex flex-col gap-md">
        <legend className="sr-only">{t('pay.method')}</legend>
        {FEE_PAYMENT_METHODS.map((option) => (
          <div key={option} className="flex flex-col gap-md">
            <RadioCard
              id={`method-${option}`}
              name="method"
              value={option}
              checked={method === option}
              onChange={() => {
                setMethod(option);
                setPhoneError(undefined);
              }}
              label={
                <span className="flex flex-wrap items-center gap-sm">
                  <span
                    className="inline-flex h-8 min-w-12 items-center justify-center rounded-md bg-surface-alt px-sm text-caption text-on-surface"
                    aria-hidden
                  >
                    {MARKS[option] ?? <CreditCard className="size-5" strokeWidth={1.75} />}
                  </span>
                  {t(`methods.${option}`)}
                  {option === FeePaymentMethod.MTN_MOMO ? (
                    <Badge tone="info">{t('pay.recommended')}</Badge>
                  ) : null}
                </span>
              }
              description={t(`methodText.${option}`)}
            />
            {method === option && mobile ? (
              <Field
                id="pay-phone"
                label={t('pay.phone', { method: t(`methods.${option}`) })}
                required
                helper={t('pay.phoneHelper')}
                error={phoneError}
                className="sm:ml-2xl sm:max-w-search"
              >
                <Input
                  id="pay-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel-national"
                  placeholder={t('pay.phonePlaceholder')}
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  aria-invalid={phoneError ? true : undefined}
                  aria-describedby={describedBy('pay-phone', { helper: true, error: phoneError })}
                />
              </Field>
            ) : null}
          </div>
        ))}
      </fieldset>

      <Button onClick={pay} disabled={pending} className="self-start">
        {pending ? t('pay.starting') : t('pay.submit', { fee })}
      </Button>

      {prompt ? (
        <PaymentPrompt
          payment={prompt}
          methodLabel={t(`methods.${prompt.method}`)}
          onSettled={settled}
        />
      ) : null}
    </Card>
  );
}
