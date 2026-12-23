'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ADMIN_NAME_MAX, type InviteAdminInput, inviteAdminSchema } from '@up-skills-hub/shared';
import { UserPlus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { inviteAdminAction } from '@/app/admin/settings/actions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { describedBy, Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

/**
 * AD11 "Invite admin" drawer (FR-ADM-10): a name and an email. The API
 * creates the account and emails a temporary password; if the email cannot
 * be sent, nothing is created and the form says so.
 */
export function InviteAdmin() {
  const t = useTranslations('AdminSettings');
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<InviteAdminInput>({
    resolver: zodResolver(inviteAdminSchema),
    defaultValues: { name: '', email: '' },
  });

  const close = () => {
    setOpen(false);
    setServerError(null);
    reset();
  };

  const submit = handleSubmit(async (values) => {
    setServerError(null);
    const result = await inviteAdminAction(values);
    if (result.ok) {
      toast(t('invite.sent', { email: values.email }));
      close();
      return;
    }
    for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
      if (field === 'name' || field === 'email') setError(field, { message });
    }
    setServerError(result.message);
  });

  return (
    <>
      <Button type="button" onClick={() => setOpen(true)}>
        <UserPlus className="size-5" strokeWidth={1.75} aria-hidden />
        {t('users.invite')}
      </Button>
      <Dialog
        open={open}
        onClose={close}
        title={t('invite.title')}
        closeLabel={t('close')}
        variant="side"
      >
        <form onSubmit={submit} noValidate className="flex flex-col gap-lg">
          <p className="text-body-sm text-on-surface-variant">{t('invite.intro')}</p>
          {serverError ? <Alert tone="error">{serverError}</Alert> : null}
          <Field id="invite-name" label={t('invite.name')} error={errors.name?.message} required>
            <Input
              id="invite-name"
              autoComplete="off"
              maxLength={ADMIN_NAME_MAX}
              placeholder={t('invite.namePlaceholder')}
              aria-required
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={describedBy('invite-name', { error: errors.name })}
              {...register('name')}
            />
          </Field>
          <Field id="invite-email" label={t('invite.email')} error={errors.email?.message} required>
            <Input
              id="invite-email"
              type="email"
              inputMode="email"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder={t('invite.emailPlaceholder')}
              aria-required
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={describedBy('invite-email', { error: errors.email })}
              {...register('email')}
            />
          </Field>
          <p className="rounded-md bg-surface-alt p-md text-body-sm text-on-surface-variant">
            {t('invite.access')}
          </p>
          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={close}>
              {t('cancel')}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? t('invite.sending') : t('invite.submit')}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
