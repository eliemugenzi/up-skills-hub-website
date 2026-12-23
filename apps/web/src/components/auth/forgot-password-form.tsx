'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { forgotPasswordSchema, Role } from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { describedBy, Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { type ResetAudience } from '@/app/(auth)/search-params';

type Result = { ok: true } | { ok: false; message: string };

/**
 * A3 "Forgot password" (FR-AUTH-06). Trainees and interns give their ID,
 * employers and staff their email. The answer is the same whether or not an account
 * exists.
 */
export function ForgotPasswordForm({
  as,
  action,
}: {
  as: ResetAudience;
  action: (input: unknown) => Promise<Result>;
}) {
  const t = useTranslations('Auth');
  const [sent, setSent] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const isTrainee = as === Role.TRAINEE;
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { as, identifier: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      const result = await action(values);
      if (result.ok) setSent(true);
      else setServerError(result.message);
    } catch {
      setServerError(t('errors.generic'));
    }
  });

  if (sent) {
    return (
      <div className="flex flex-col gap-lg">
        <Alert tone="success">{t('forgot.sent')}</Alert>
        <Button
          variant="secondary"
          fullWidth
          onClick={() => {
            reset({ as, identifier: '' });
            setSent(false);
          }}
        >
          {t('forgot.sendAgain')}
        </Button>
      </div>
    );
  }

  const error = errors.identifier?.message;
  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-lg">
      {serverError ? <Alert tone="error">{serverError}</Alert> : null}
      <input type="hidden" {...register('as')} />
      <Field
        id="forgot-identifier"
        label={isTrainee ? t('forgot.memberId') : t('forgot.email')}
        error={error}
      >
        <Input
          id="forgot-identifier"
          type={isTrainee ? 'text' : 'email'}
          inputMode={isTrainee ? 'text' : 'email'}
          autoComplete="username"
          autoCapitalize={isTrainee ? 'characters' : 'none'}
          spellCheck={false}
          placeholder={
            isTrainee
              ? t('login.memberIdPlaceholder')
              : as === Role.ADMIN
                ? t('staff.emailPlaceholder')
                : t('forgot.emailPlaceholder')
          }
          aria-required
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy('forgot-identifier', { error })}
          {...register('identifier')}
        />
      </Field>
      <Button type="submit" fullWidth disabled={isSubmitting}>
        {t('forgot.submit')}
      </Button>
    </form>
  );
}
