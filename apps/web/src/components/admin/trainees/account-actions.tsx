'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { TraineeAccountStatus, updateTraineeSchema } from '@up-skills-hub/shared';
import { KeyRound, Pencil, UserCheck, UserX } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import {
  resetPasswordAction,
  setActiveAction,
  updateTraineeAction,
} from '@/app/admin/trainees/actions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { describedBy, Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

type Account = {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  status: TraineeAccountStatus;
};
type Open = 'edit' | 'reset' | 'deactivate' | null;

/**
 * Ad2 account header actions: edit the contact details, reset the password
 * (a new temporary one is emailed) and deactivate or reactivate. The API
 * signs the person out when the password is reset or the account deactivated.
 */
export function AccountActions({ account }: { account: Account }) {
  const t = useTranslations('AdminTrainees.detail');
  const close = useTranslations('AdminTrainees')('close');
  const [open, setOpen] = useState<Open>(null);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const deactivated = account.status === TraineeAccountStatus.DEACTIVATED;

  const run = (action: () => Promise<{ ok: boolean; message?: string }>, success: string) =>
    startTransition(async () => {
      const result = await action();
      setOpen(null);
      setMessage(
        result.ok
          ? { tone: 'success', text: success }
          : { tone: 'error', text: result.message ?? '' },
      );
    });

  return (
    <div className="flex flex-col gap-md">
      <div className="flex flex-wrap gap-sm">
        <Button type="button" variant="secondary" size="compact" onClick={() => setOpen('edit')}>
          <Pencil className="size-4" strokeWidth={1.75} aria-hidden />
          {t('edit')}
        </Button>
        {!deactivated ? (
          <Button type="button" variant="secondary" size="compact" onClick={() => setOpen('reset')}>
            <KeyRound className="size-4" strokeWidth={1.75} aria-hidden />
            {t('resetPassword')}
          </Button>
        ) : null}
        {deactivated ? (
          <Button
            type="button"
            variant="secondary"
            size="compact"
            disabled={pending}
            onClick={() => run(() => setActiveAction(account.id, true), t('reactivated'))}
          >
            <UserCheck className="size-4" strokeWidth={1.75} aria-hidden />
            {t('reactivate')}
          </Button>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="compact"
            className="text-error hover:bg-error-container"
            onClick={() => setOpen('deactivate')}
          >
            <UserX className="size-4" strokeWidth={1.75} aria-hidden />
            {t('deactivate')}
          </Button>
        )}
      </div>
      {message ? (
        <Alert tone={message.tone}>
          <span role={message.tone === 'success' ? 'status' : undefined}>{message.text}</span>
        </Alert>
      ) : null}

      <EditDialog
        account={account}
        open={open === 'edit'}
        onClose={() => setOpen(null)}
        onSaved={() => {
          setOpen(null);
          setMessage(null);
        }}
      />

      <Dialog
        open={open === 'reset'}
        onClose={() => setOpen(null)}
        title={t('resetDialog.title')}
        closeLabel={close}
        footer={
          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => setOpen(null)}>
              {t('resetDialog.cancel')}
            </Button>
            <Button
              type="button"
              disabled={pending}
              onClick={() =>
                run(
                  () => resetPasswordAction(account.id),
                  t('resetDialog.done', { email: account.email ?? '' }),
                )
              }
            >
              {pending ? t('resetDialog.working') : t('resetDialog.confirm')}
            </Button>
          </div>
        }
      >
        <p className="text-body-md text-on-surface">
          {t('resetDialog.text', { name: account.fullName, email: account.email ?? '' })}
        </p>
      </Dialog>

      <Dialog
        open={open === 'deactivate'}
        onClose={() => setOpen(null)}
        title={t('deactivateDialog.title', { name: account.fullName })}
        closeLabel={close}
        footer={
          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => setOpen(null)}>
              {t('deactivateDialog.cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={pending}
              onClick={() => run(() => setActiveAction(account.id, false), t('deactivated'))}
            >
              {pending ? t('deactivateDialog.working') : t('deactivateDialog.confirm')}
            </Button>
          </div>
        }
      >
        <p className="text-body-md text-on-surface">{t('deactivateDialog.text')}</p>
      </Dialog>
    </div>
  );
}

function EditDialog({
  account,
  open,
  onClose,
  onSaved,
}: {
  account: Account;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useTranslations('AdminTrainees');
  const formId = useId();
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm({
    resolver: zodResolver(updateTraineeSchema),
    values: { fullName: account.fullName, email: account.email ?? '', phone: account.phone ?? '' },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null);
    const result = await updateTraineeAction(account.id, values);
    if (result.ok) {
      onSaved();
      return;
    }
    const fields = Object.entries(result.fieldErrors ?? {});
    for (const [field, message] of fields) {
      form.setError(field as 'fullName' | 'email' | 'phone', { message });
    }
    if (!fields.length) setServerError(result.message);
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('detail.editDialog.title')}
      closeLabel={t('close')}
      footer={
        <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t('detail.editDialog.cancel')}
          </Button>
          <Button type="submit" form={formId} disabled={isSubmitting}>
            {isSubmitting ? t('detail.editDialog.saving') : t('detail.editDialog.save')}
          </Button>
        </div>
      }
    >
      <form id={formId} onSubmit={onSubmit} noValidate className="flex flex-col gap-lg">
        {serverError ? <Alert tone="error">{serverError}</Alert> : null}
        <Field
          id="edit-name"
          label={t('create.fullName')}
          error={errors.fullName?.message}
          required
        >
          <Input
            id="edit-name"
            aria-invalid={errors.fullName ? true : undefined}
            aria-describedby={describedBy('edit-name', { error: errors.fullName })}
            {...form.register('fullName')}
          />
        </Field>
        <Field
          id="edit-email"
          label={t('create.email')}
          helper={t('detail.editDialog.emailNote')}
          error={errors.email?.message}
          required
        >
          <Input
            id="edit-email"
            type="email"
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={describedBy('edit-email', { helper: true, error: errors.email })}
            {...form.register('email')}
          />
        </Field>
        <Field
          id="edit-phone"
          label={t('create.phone')}
          helper={t('create.phoneHelp')}
          error={errors.phone?.message}
          required
        >
          <Input
            id="edit-phone"
            type="tel"
            aria-invalid={errors.phone ? true : undefined}
            aria-describedby={describedBy('edit-phone', { helper: true, error: errors.phone })}
            {...form.register('phone')}
          />
        </Field>
      </form>
    </Dialog>
  );
}
