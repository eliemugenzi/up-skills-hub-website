'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { formatRwf, RejectReason, rejectTaskSchema } from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { approveTaskAction, rejectTaskAction } from '@/app/admin/tasks/actions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Radio } from '@/components/ui/checkbox';
import { Dialog } from '@/components/ui/dialog';
import { describedBy, Field, FieldError } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

export type ReviewTarget = { id: string; title: string; feeRwf: number };

const REASONS = Object.values(RejectReason);

/**
 * AD4 decision on one paid task (FR-ADM-04): Approve and publish (confirmed
 * in a dialog) or Reject with a reason, which the API emails to the employer
 * and follows with an automatic (simulated) refund of the posting fee.
 */
export function TaskReviewActions({ task }: { task: ReviewTarget }) {
  const t = useTranslations('AdminTasks');
  const toast = useToast();
  const [open, setOpen] = useState<'approve' | 'reject' | null>(null);
  const [pending, startTransition] = useTransition();

  const approve = () =>
    startTransition(async () => {
      const result = await approveTaskAction(task.id);
      setOpen(null);
      if (result.ok) toast(t('actions.approved', { title: task.title }));
      else toast(result.message, 'error');
    });

  return (
    <div className="flex flex-col gap-sm">
      <Button type="button" onClick={() => setOpen('approve')}>
        {t('actions.approve')}
      </Button>
      <Button type="button" variant="secondary" onClick={() => setOpen('reject')}>
        {t('actions.reject')}
      </Button>

      <Dialog
        open={open === 'approve'}
        onClose={() => setOpen(null)}
        title={t('approveDialog.title', { title: task.title })}
        closeLabel={t('close')}
        footer={
          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => setOpen(null)}>
              {t('cancel')}
            </Button>
            <Button type="button" disabled={pending} onClick={approve}>
              {pending ? t('actions.working') : t('approveDialog.confirm')}
            </Button>
          </div>
        }
      >
        <p className="text-body-md text-on-surface">{t('approveDialog.text')}</p>
      </Dialog>

      <RejectTaskDialog
        task={task}
        open={open === 'reject'}
        onClose={() => setOpen(null)}
        onDone={() => {
          setOpen(null);
          toast(t('actions.rejected', { title: task.title }));
        }}
      />
    </div>
  );
}

export function RejectTaskDialog({
  task,
  open,
  onClose,
  onDone,
}: {
  task: ReviewTarget;
  open: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const t = useTranslations('AdminTasks');
  const formId = useId();
  const reasonId = `${formId}-reason`;
  const messageId = `${formId}-message`;
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm({
    resolver: zodResolver(rejectTaskSchema),
    defaultValues: { reason: undefined as unknown as RejectReason, message: '' },
  });
  const { errors, isSubmitting } = form.formState;
  const other = useWatch({ control: form.control, name: 'reason' }) === RejectReason.OTHER;

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null);
    const result = await rejectTaskAction(task.id, values);
    if (result.ok) {
      form.reset();
      onDone();
      return;
    }
    if (result.fieldErrors?.message) {
      form.setError('message', { message: result.fieldErrors.message });
    } else setServerError(result.message);
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('rejectDialog.title')}
      closeLabel={t('close')}
      footer={
        <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button type="submit" form={formId} variant="destructive" disabled={isSubmitting}>
            {isSubmitting ? t('actions.working') : t('rejectDialog.confirm')}
          </Button>
        </div>
      }
    >
      <form id={formId} onSubmit={onSubmit} noValidate className="flex flex-col gap-lg">
        <p className="text-label text-on-surface">{task.title}</p>
        {serverError ? <Alert tone="error">{serverError}</Alert> : null}
        <fieldset
          className="flex flex-col"
          aria-describedby={errors.reason ? `${reasonId}-error` : undefined}
        >
          <legend className="mb-xs text-label text-on-surface">
            {t('rejectDialog.reason')}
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
              label={t(`rejectReasons.${reason}`)}
              {...form.register('reason')}
            />
          ))}
          <FieldError id={`${reasonId}-error`} message={errors.reason?.message} />
        </fieldset>
        <Field
          id={messageId}
          label={t('rejectDialog.message')}
          helper={t('rejectDialog.messageHelp')}
          error={errors.message?.message}
          required={other}
        >
          <Textarea
            id={messageId}
            rows={4}
            maxLength={1000}
            aria-invalid={errors.message ? true : undefined}
            aria-describedby={describedBy(messageId, { helper: true, error: errors.message })}
            {...form.register('message')}
          />
        </Field>
        <Alert tone="info">{t('rejectDialog.refund', { fee: formatRwf(task.feeRwf) })}</Alert>
      </form>
    </Dialog>
  );
}
