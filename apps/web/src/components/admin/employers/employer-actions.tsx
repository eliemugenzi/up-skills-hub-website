'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  EMPLOYER_REJECTION_MAX,
  EmployerAccountStatus,
  rejectEmployerSchema,
} from '@up-skills-hub/shared';
import { Check, KeyRound, UserCheck, UserX, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import {
  type EmployerAction,
  employerAction,
  rejectEmployerAction,
} from '@/app/admin/employers/actions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { describedBy, Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

export type EmployerActionsTarget = {
  id: string;
  name: string;
  email: string | null;
  status: EmployerAccountStatus;
};
type Open = 'approve' | 'reject' | 'deactivate' | 'resend' | null;

/**
 * AD3 actions for one employer (FR-ADM-02): Approve and Reject while the
 * request is pending; Resend login details and Deactivate once approved;
 * Reactivate once deactivated. Every action asks for confirmation; Reject
 * needs a reason, which the API emails to the applicant.
 */
export function EmployerActions({ employer }: { employer: EmployerActionsTarget }) {
  const t = useTranslations('AdminEmployers');
  const [open, setOpen] = useState<Open>(null);
  // A toast, not an inline message: approving or rejecting moves the
  // employer to another tab, so this card disappears from the list.
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const values = { name: employer.name, email: employer.email ?? '' };

  const run = (action: EmployerAction, success: string) =>
    startTransition(async () => {
      const result = await employerAction(employer.id, action);
      setOpen(null);
      if (result.ok) toast(success);
      else toast(result.message, 'error');
    });

  const confirmFooter = (label: string, onConfirm: () => void, destructive = false) => (
    <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
      <Button type="button" variant="ghost" onClick={() => setOpen(null)}>
        {t('cancel')}
      </Button>
      <Button
        type="button"
        variant={destructive ? 'destructive' : 'primary'}
        disabled={pending}
        onClick={onConfirm}
      >
        {pending ? t('actions.working') : label}
      </Button>
    </div>
  );

  return (
    <div className="flex flex-col gap-md">
      <div className="flex flex-wrap gap-sm sm:justify-end">
        {employer.status === EmployerAccountStatus.PENDING ? (
          <>
            <Button
              type="button"
              variant="secondary"
              size="compact"
              onClick={() => setOpen('reject')}
            >
              <X className="size-4" strokeWidth={1.75} aria-hidden />
              {t('actions.reject')}
            </Button>
            <Button type="button" size="compact" onClick={() => setOpen('approve')}>
              <Check className="size-4" strokeWidth={1.75} aria-hidden />
              {t('actions.approve')}
            </Button>
          </>
        ) : null}
        {employer.status === EmployerAccountStatus.REJECTED ? (
          <Button
            type="button"
            variant="secondary"
            size="compact"
            onClick={() => setOpen('approve')}
          >
            <Check className="size-4" strokeWidth={1.75} aria-hidden />
            {t('actions.approve')}
          </Button>
        ) : null}
        {employer.status === EmployerAccountStatus.APPROVED ? (
          <>
            <Button
              type="button"
              variant="secondary"
              size="compact"
              onClick={() => setOpen('resend')}
            >
              <KeyRound className="size-4" strokeWidth={1.75} aria-hidden />
              {t('actions.resend')}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="compact"
              className="text-error hover:bg-error-container"
              onClick={() => setOpen('deactivate')}
            >
              <UserX className="size-4" strokeWidth={1.75} aria-hidden />
              {t('actions.deactivate')}
            </Button>
          </>
        ) : null}
        {employer.status === EmployerAccountStatus.DEACTIVATED ? (
          <Button
            type="button"
            variant="secondary"
            size="compact"
            disabled={pending}
            onClick={() => run('reactivate', t('actions.reactivated', values))}
          >
            <UserCheck className="size-4" strokeWidth={1.75} aria-hidden />
            {t('actions.reactivate')}
          </Button>
        ) : null}
      </div>

      <Dialog
        open={open === 'approve'}
        onClose={() => setOpen(null)}
        title={t('approveDialog.title', values)}
        closeLabel={t('close')}
        footer={confirmFooter(t('approveDialog.confirm'), () =>
          run('approve', t('actions.approved', values)),
        )}
      >
        <p className="text-body-md text-on-surface">{t('approveDialog.text', values)}</p>
      </Dialog>

      <Dialog
        open={open === 'resend'}
        onClose={() => setOpen(null)}
        title={t('resendDialog.title')}
        closeLabel={t('close')}
        footer={confirmFooter(t('resendDialog.confirm'), () =>
          run('resend-login', t('actions.resent', values)),
        )}
      >
        <p className="text-body-md text-on-surface">{t('resendDialog.text', values)}</p>
      </Dialog>

      <Dialog
        open={open === 'deactivate'}
        onClose={() => setOpen(null)}
        title={t('deactivateDialog.title', values)}
        closeLabel={t('close')}
        footer={confirmFooter(
          t('deactivateDialog.confirm'),
          () => run('deactivate', t('actions.deactivated', values)),
          true,
        )}
      >
        <p className="text-body-md text-on-surface">{t('deactivateDialog.text')}</p>
      </Dialog>

      <RejectDialog
        employer={employer}
        open={open === 'reject'}
        onClose={() => setOpen(null)}
        onDone={() => {
          setOpen(null);
          toast(t('actions.rejected', values));
        }}
      />
    </div>
  );
}

function RejectDialog({
  employer,
  open,
  onClose,
  onDone,
}: {
  employer: EmployerActionsTarget;
  open: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const t = useTranslations('AdminEmployers');
  const formId = useId();
  const fieldId = `${formId}-reason`;
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm({
    resolver: zodResolver(rejectEmployerSchema),
    defaultValues: { reason: '' },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null);
    const result = await rejectEmployerAction(employer.id, values);
    if (result.ok) {
      form.reset();
      onDone();
      return;
    }
    if (result.fieldErrors?.reason) form.setError('reason', { message: result.fieldErrors.reason });
    else setServerError(result.message);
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
        <p className="text-label text-on-surface">{employer.name}</p>
        {serverError ? <Alert tone="error">{serverError}</Alert> : null}
        <Field
          id={fieldId}
          label={t('rejectDialog.reason')}
          helper={t('rejectDialog.reasonHelp')}
          error={errors.reason?.message}
          required
        >
          <Textarea
            id={fieldId}
            rows={4}
            maxLength={EMPLOYER_REJECTION_MAX}
            aria-invalid={errors.reason ? true : undefined}
            aria-describedby={describedBy(fieldId, { helper: true, error: errors.reason })}
            {...form.register('reason')}
          />
        </Field>
      </form>
    </Dialog>
  );
}
