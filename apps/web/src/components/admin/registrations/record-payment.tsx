'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  PAYMENT_METHODS,
  type RecordRegistrationPaymentInput,
  recordRegistrationPaymentSchema,
} from '@up-skills-hub/shared';
import { CircleCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { recordPaymentAction } from '@/app/admin/registrations/actions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { describedBy, Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { kigaliToday } from './registration-format';

type FormValues = {
  amount: number;
  method: RecordRegistrationPaymentInput['method'];
  reference: string;
  paidOn: string;
};

/**
 * Ad7 "Record payment" dialog: the Admin enters the registration fee as they
 * checked it on the proof. Checked with the shared schema here and again by
 * the API; saving moves the registration to Payment received.
 */
export function RecordPayment({
  registrationId,
  title,
  buttonLabel,
  defaultAmount,
}: {
  registrationId: string;
  /** "Aline Uwase · Frontend Development + English B1". */
  title: string;
  buttonLabel: string;
  defaultAmount: number;
}) {
  const t = useTranslations('AdminRegistrations');
  const formId = useId();
  const [open, setOpen] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const today = kigaliToday();
  const form = useForm<FormValues>({
    resolver: zodResolver(recordRegistrationPaymentSchema) as never,
    defaultValues: { amount: defaultAmount, method: 'MTN_MOMO', reference: '', paidOn: today },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null);
    const result = await recordPaymentAction(registrationId, values);
    if (result.ok) {
      setOpen(false);
      form.reset({ ...values, reference: '' });
      return;
    }
    for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
      form.setError(field as keyof FormValues, { message });
    }
    if (!result.fieldErrors) setServerError(result.message);
  });

  const close = () => {
    setOpen(false);
    setServerError(null);
  };

  return (
    <>
      <Button type="button" onClick={() => setOpen(true)}>
        <CircleCheck className="size-5" strokeWidth={1.75} aria-hidden />
        {buttonLabel}
      </Button>
      <Dialog
        open={open}
        onClose={close}
        title={t('paymentDialog.title')}
        closeLabel={t('close')}
        footer={
          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={close}>
              {t('paymentDialog.cancel')}
            </Button>
            <Button type="submit" form={formId} disabled={isSubmitting}>
              {isSubmitting ? t('paymentDialog.saving') : t('paymentDialog.save')}
            </Button>
          </div>
        }
      >
        <form id={formId} onSubmit={onSubmit} noValidate className="flex flex-col gap-lg">
          <p className="text-body-sm text-on-surface-variant">{title}</p>
          {serverError ? <Alert tone="error">{serverError}</Alert> : null}
          <Field
            id="payment-amount"
            label={t('paymentDialog.amount')}
            error={errors.amount?.message}
            required
          >
            <Input
              id="payment-amount"
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              suffix="RWF"
              aria-invalid={errors.amount ? true : undefined}
              aria-describedby={describedBy('payment-amount', { error: errors.amount })}
              {...form.register('amount', { valueAsNumber: true })}
            />
          </Field>
          <Field id="payment-method" label={t('paymentDialog.method')} required>
            <Select id="payment-method" {...form.register('method')}>
              {PAYMENT_METHODS.map((method) => (
                <option key={method} value={method}>
                  {t(`paymentDialog.methods.${method}`)}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            id="payment-reference"
            label={t('paymentDialog.reference')}
            helper={t('paymentDialog.referenceHelp')}
            error={errors.reference?.message}
          >
            <Input
              id="payment-reference"
              maxLength={60}
              autoComplete="off"
              aria-invalid={errors.reference ? true : undefined}
              aria-describedby={describedBy('payment-reference', {
                helper: true,
                error: errors.reference,
              })}
              {...form.register('reference')}
            />
          </Field>
          <Field
            id="payment-date"
            label={t('paymentDialog.paidOn')}
            error={errors.paidOn?.message}
            required
          >
            <Input
              id="payment-date"
              type="date"
              max={today}
              aria-invalid={errors.paidOn ? true : undefined}
              aria-describedby={describedBy('payment-date', { error: errors.paidOn })}
              {...form.register('paidOn')}
            />
          </Field>
        </form>
      </Dialog>
    </>
  );
}
