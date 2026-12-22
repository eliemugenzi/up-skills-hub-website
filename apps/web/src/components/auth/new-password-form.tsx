'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { newPasswordFormSchema } from '@up-skills-hub/shared';
import { unstable_rethrow } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { describedBy, Field } from '@/components/ui/field';
import { PasswordInput } from '@/components/ui/password-input';
import { PasswordRules } from './password-rules';

type Result = { ok: true } | { ok: false; message: string };

/**
 * New password + confirmation with the live rule checklist (FR-AUTH-03),
 * shared by first login and password reset. `onSubmit` returns a failure
 * message, or redirects / reports success to the parent.
 */
export function NewPasswordForm({
  submitLabel,
  onSubmit,
}: {
  submitLabel: string;
  onSubmit: (newPassword: string) => Promise<Result | void>;
}) {
  const t = useTranslations('Auth');
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(newPasswordFormSchema),
    defaultValues: { newPassword: '', confirmPassword: '' },
  });
  const value = useWatch({ control, name: 'newPassword' });

  const submit = handleSubmit(async ({ newPassword }) => {
    setServerError(null);
    try {
      const result = await onSubmit(newPassword);
      if (result && !result.ok) setServerError(result.message);
    } catch (error) {
      unstable_rethrow(error);
      setServerError(t('errors.generic'));
    }
  });

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-lg">
      {serverError ? <Alert tone="error">{serverError}</Alert> : null}
      <Field id="new-password" label={t('password.new')} error={errors.newPassword?.message}>
        <PasswordInput
          id="new-password"
          autoComplete="new-password"
          placeholder={t('password.newPlaceholder')}
          showLabel={t('showPassword')}
          hideLabel={t('hidePassword')}
          aria-required
          aria-invalid={errors.newPassword ? true : undefined}
          aria-describedby={[
            describedBy('new-password', { error: errors.newPassword }),
            'new-password-rules',
          ]
            .filter(Boolean)
            .join(' ')}
          {...register('newPassword')}
        />
      </Field>
      <PasswordRules id="new-password-rules" value={value} />
      <Field
        id="confirm-password"
        label={t('password.confirm')}
        error={errors.confirmPassword?.message}
      >
        <PasswordInput
          id="confirm-password"
          autoComplete="new-password"
          placeholder={t('password.confirmPlaceholder')}
          showLabel={t('showPassword')}
          hideLabel={t('hidePassword')}
          aria-required
          aria-invalid={errors.confirmPassword ? true : undefined}
          aria-describedby={describedBy('confirm-password', { error: errors.confirmPassword })}
          {...register('confirmPassword')}
        />
      </Field>
      <Button type="submit" fullWidth disabled={isSubmitting}>
        {submitLabel}
      </Button>
    </form>
  );
}
