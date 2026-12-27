'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { RefundReason, refundPaymentSchema } from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { refundPaymentAction } from '@/app/admin/payments/actions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Radio } from '@/components/ui/checkbox';
import { Dialog } from '@/components/ui/dialog';
import { describedBy, Field, FieldError } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

export type RefundTarget = {
  id: string;
  reference: string;
  amount: string;
  employer: string;
  task: string;
};

/** Rejection refunds happen on their own (AD4), so an admin picks one of the others. */
const REASONS = [RefundReason.DUPLICATE, RefundReason.OTHER] as const;

/**
 * AD6 Refund (FR-ADM-05, SRD Q3): only shown for a paid fee whose task is not
 * live yet. The reason (and a note, required for Other) goes to the audit log.
 */
export function RefundPayment({ payment }: { payment: RefundTarget }) {
  const t = useTranslations('AdminPayments');
  const toast = useToast();
  const formId = useId();
  const reasonId = `${formId}-reason`;
  const noteId = `${formId}-note`;
  const [open, setOpen] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm({
    resolver: zodResolver(refundPaymentSchema),
    defaultValues: { reason: undefined as unknown as RefundReason, note: '' },
  });
  const { errors, isSubmitting } = form.formState;
  const other = useWatch({ control: form.control, name: 'reason' }) === RefundReason.OTHER;
  const close = () => {
    setOpen(false);
    setServerError(null);
    form.reset();
  };

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null);
    const result = await refundPaymentAction(payment.id, values);
    if (result.ok) {
      close();
      toast(t('refund.done', { reference: payment.reference }));
      return;
    }
    if (result.fieldErrors?.note) form.setError('note', { message: result.fieldErrors.note });
    else setServerError(result.message);
  });

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="compact"
        className="text-error hover:bg-error-container"
        aria-label={t('refund.buttonLabel', { reference: payment.reference })}
        onClick={() => setOpen(true)}
      >
        {t('refund.button')}
      </Button>
      <Dialog
        open={open}
        onClose={close}
        title={t('refund.title', { amount: payment.amount })}
        closeLabel={t('close')}
        footer={
          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={close}>
              {t('cancel')}
            </Button>
            <Button type="submit" form={formId} variant="destructive" disabled={isSubmitting}>
              {isSubmitting ? t('refund.working') : t('refund.confirm')}
            </Button>
          </div>
        }
      >
        <form id={formId} onSubmit={onSubmit} noValidate className="flex flex-col gap-lg">
          <p className="text-body-md text-on-surface">
            {t('refund.text', {
              employer: payment.employer,
              amount: payment.amount,
              task: payment.task,
            })}
          </p>
          {serverError ? <Alert tone="error">{serverError}</Alert> : null}
          <fieldset
            className="flex flex-col"
            aria-describedby={errors.reason ? `${reasonId}-error` : undefined}
          >
            <legend className="mb-xs text-label text-on-surface">
              {t('refund.reason')}
              <span className="text-error" aria-hidden>
                {' '}
                *
              </span>
            </legend>
            {REASONS.map((reason) => (
              <Radio
                key={reason}
                id={`${reasonId}-${reason}`}
                value={reason}
                label={t(`refundReasons.${reason}`)}
                {...form.register('reason')}
              />
            ))}
            <FieldError id={`${reasonId}-error`} message={errors.reason?.message} />
          </fieldset>
          <Field
            id={noteId}
            label={t('refund.note')}
            helper={t('refund.noteHelp')}
            error={errors.note?.message}
            required={other}
          >
            <Textarea
              id={noteId}
              rows={3}
              maxLength={500}
              aria-invalid={errors.note ? true : undefined}
              aria-describedby={describedBy(noteId, { helper: true, error: errors.note })}
              {...form.register('note')}
            />
          </Field>
        </form>
      </Dialog>
    </>
  );
}
