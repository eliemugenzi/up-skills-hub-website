'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  DISPUTE_DESCRIPTION_MAX,
  DISPUTE_REASONS,
  type DisputeReason,
  openDisputeSchema,
} from '@up-skills-hub/shared';
import { ShieldAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Radio } from '@/components/ui/checkbox';
import { Dialog } from '@/components/ui/dialog';
import { describedBy, Field, FieldError } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { openDisputeAction } from '@/lib/disputes/actions';

/**
 * FR-HIR-07: "Open a dispute" for the employer or the hired trainee, with a
 * reason and what happened. Shown only while the API says it is allowed
 * (in progress, or up to 14 days after completion, and none open).
 */
export function OpenDisputeButton({
  taskId,
  side,
  variant = 'ghost',
  fullWidth,
}: {
  taskId: string;
  side: 'employer' | 'trainee';
  variant?: 'secondary' | 'ghost';
  fullWidth?: boolean;
}) {
  const t = useTranslations('Disputes');
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const formId = useId();
  const reasonId = `${formId}-reason`;
  const descriptionId = `${formId}-description`;
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm({
    resolver: zodResolver(openDisputeSchema),
    defaultValues: { reason: undefined as unknown as DisputeReason, description: '' },
  });
  const { errors, isSubmitting } = form.formState;

  const close = () => {
    setOpen(false);
    setServerError(null);
  };

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null);
    const result = await openDisputeAction(taskId, side, values);
    if (result.ok) {
      form.reset();
      setOpen(false);
      toast(t('opened'));
      return;
    }
    if (result.fieldErrors?.description) {
      form.setError('description', { message: result.fieldErrors.description });
    } else setServerError(result.message);
  });

  return (
    <>
      <Button type="button" variant={variant} fullWidth={fullWidth} onClick={() => setOpen(true)}>
        <ShieldAlert className="size-5" strokeWidth={1.75} aria-hidden />
        {t('open')}
      </Button>
      <Dialog
        open={open}
        onClose={close}
        title={t('dialogTitle')}
        closeLabel={t('close')}
        footer={
          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={close}>
              {t('cancel')}
            </Button>
            <Button type="submit" form={formId} variant="destructive" disabled={isSubmitting}>
              {isSubmitting ? t('working') : t('submit')}
            </Button>
          </div>
        }
      >
        <form id={formId} onSubmit={onSubmit} noValidate className="flex flex-col gap-lg">
          <p className="text-body-sm text-on-surface-variant">{t('dialogIntro')}</p>
          {serverError ? <Alert tone="error">{serverError}</Alert> : null}
          <fieldset
            className="flex flex-col"
            aria-describedby={errors.reason ? `${reasonId}-error` : undefined}
          >
            <legend className="mb-xs text-label text-on-surface">
              {t('reason')}
              <span className="text-error" aria-hidden>
                {' '}
                *
              </span>
            </legend>
            {DISPUTE_REASONS.map((reason) => (
              <Radio
                key={reason}
                id={`${reasonId}-${reason}`}
                value={reason}
                label={t(`reasons.${reason}`)}
                {...form.register('reason')}
              />
            ))}
            <FieldError id={`${reasonId}-error`} message={errors.reason?.message} />
          </fieldset>
          <Field
            id={descriptionId}
            label={t('description')}
            helper={t('descriptionHelp')}
            error={errors.description?.message}
            required
          >
            <Textarea
              id={descriptionId}
              rows={5}
              maxLength={DISPUTE_DESCRIPTION_MAX}
              aria-invalid={errors.description ? true : undefined}
              aria-describedby={describedBy(descriptionId, {
                helper: true,
                error: errors.description,
              })}
              {...form.register('description')}
            />
          </Field>
        </form>
      </Dialog>
    </>
  );
}
