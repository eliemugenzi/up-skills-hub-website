'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  ADMIN_NAME_MAX,
  type ChangePasswordFormInput,
  changePasswordFormSchema,
  type UpdateAdminAccountInput,
  updateAdminAccountSchema,
} from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { changePasswordAction, updateAccountAction } from '@/app/admin/settings/actions';
import { PasswordRules } from '@/components/auth/password-rules';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { describedBy, Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { useToast } from '@/components/ui/toast';

/**
 * AD11 My account → Profile: your name; the email is your login and is shown,
 * not edited. Trainers use it too, with their own action (SRD 5.2).
 */
export function AccountNameForm({
  name,
  email,
  save = updateAccountAction,
}: {
  name: string;
  email: string;
  save?: (values: UpdateAdminAccountInput) => Promise<{ ok: boolean; message?: string }>;
}) {
  const t = useTranslations('AdminSettings.account');
  const toast = useToast();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<UpdateAdminAccountInput>({
    resolver: zodResolver(updateAdminAccountSchema),
    defaultValues: { name },
  });

  const submit = handleSubmit(async (values) => {
    setServerError(null);
    const result = await save(values);
    if (!result.ok) {
      setServerError(result.message ?? null);
      return;
    }
    reset(values);
    toast(t('nameSaved'));
  });

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-lg">
      {serverError ? <Alert tone="error">{serverError}</Alert> : null}
      <Field id="account-name" label={t('name')} error={errors.name?.message} required>
        <Input
          id="account-name"
          autoComplete="name"
          maxLength={ADMIN_NAME_MAX}
          aria-required
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={describedBy('account-name', { error: errors.name })}
          {...register('name')}
        />
      </Field>
      <Field id="account-email" label={t('email')} helper={t('emailHint')}>
        <Input
          id="account-email"
          type="email"
          value={email}
          readOnly
          aria-describedby={describedBy('account-email', { helper: true })}
        />
      </Field>
      <div className="flex justify-end">
        <Button type="submit" variant="secondary" disabled={isSubmitting || !isDirty}>
          {isSubmitting ? t('saving') : t('saveName')}
        </Button>
      </div>
    </form>
  );
}

/**
 * AD11 My account → Password: needs the current password. The API keeps this
 * session and signs out every other one.
 */
export function ChangePasswordForm() {
  const t = useTranslations('AdminSettings.account');
  const auth = useTranslations('Auth');
  const toast = useToast();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordFormInput>({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });
  const value = useWatch({ control, name: 'newPassword' });

  const submit = handleSubmit(async ({ currentPassword, newPassword }) => {
    setServerError(null);
    const result = await changePasswordAction({ currentPassword, newPassword });
    if (result.ok) {
      reset();
      toast(t('passwordChanged'));
      return;
    }
    if (result.fieldErrors?.newPassword) {
      setError('newPassword', { message: result.fieldErrors.newPassword });
    }
    setServerError(result.message);
  });

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-lg">
      {serverError ? <Alert tone="error">{serverError}</Alert> : null}
      <Field
        id="current-password"
        label={t('currentPassword')}
        error={errors.currentPassword?.message}
        required
      >
        <PasswordInput
          id="current-password"
          autoComplete="current-password"
          placeholder={t('currentPlaceholder')}
          showLabel={auth('showPassword')}
          hideLabel={auth('hidePassword')}
          aria-required
          aria-invalid={errors.currentPassword ? true : undefined}
          aria-describedby={describedBy('current-password', { error: errors.currentPassword })}
          {...register('currentPassword')}
        />
      </Field>
      <Field
        id="account-new-password"
        label={auth('password.new')}
        error={errors.newPassword?.message}
        required
      >
        <PasswordInput
          id="account-new-password"
          autoComplete="new-password"
          placeholder={auth('password.newPlaceholder')}
          showLabel={auth('showPassword')}
          hideLabel={auth('hidePassword')}
          aria-required
          aria-invalid={errors.newPassword ? true : undefined}
          aria-describedby={[
            describedBy('account-new-password', { error: errors.newPassword }),
            'account-new-password-rules',
          ]
            .filter(Boolean)
            .join(' ')}
          {...register('newPassword')}
        />
      </Field>
      <PasswordRules id="account-new-password-rules" value={value} />
      <Field
        id="account-confirm-password"
        label={auth('password.confirm')}
        error={errors.confirmPassword?.message}
        required
      >
        <PasswordInput
          id="account-confirm-password"
          autoComplete="new-password"
          placeholder={auth('password.confirmPlaceholder')}
          showLabel={auth('showPassword')}
          hideLabel={auth('hidePassword')}
          aria-required
          aria-invalid={errors.confirmPassword ? true : undefined}
          aria-describedby={describedBy('account-confirm-password', {
            error: errors.confirmPassword,
          })}
          {...register('confirmPassword')}
        />
      </Field>
      <div className="flex justify-end">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? t('saving') : t('changePassword')}
        </Button>
      </div>
    </form>
  );
}
