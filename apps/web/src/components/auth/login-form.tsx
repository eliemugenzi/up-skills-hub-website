'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { employerLoginSchema, Role, traineeLoginSchema } from '@up-skills-hub/shared';
import Link from 'next/link';
import { unstable_rethrow } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { type Resolver, useForm } from 'react-hook-form';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { describedBy, Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { type Audience } from '@/app/(auth)/search-params';
import { toUrlValue } from '@/lib/url-enum';

type Failure = { ok: false; message: string };
type LoginValues = { memberId?: string; email?: string; password: string; remember: boolean };
export type LoginAction = (input: unknown, next?: string) => Promise<Failure>;

/**
 * A1 login form. Trainees and interns sign in with their ID (FR-AUTH-01),
 * employers with their email (FR-AUTH-04). On success the server action
 * redirects; on failure it returns the message to show, e.g. the attempts left.
 */
export function LoginForm({
  as,
  action,
  next,
}: {
  as: Audience;
  action: LoginAction;
  next?: string;
}) {
  const t = useTranslations('Auth');
  const [serverError, setServerError] = useState<string | null>(null);
  const isTrainee = as === Role.TRAINEE;
  const identifier = isTrainee ? 'memberId' : 'email';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    // One form, two schemas: the tab decides which fields are checked.
    resolver: (isTrainee
      ? zodResolver(traineeLoginSchema)
      : zodResolver(employerLoginSchema)) as unknown as Resolver<LoginValues>,
    defaultValues: { [identifier]: '', password: '', remember: false },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      const result = await action(values, next);
      // A successful login redirects, so only failures come back.
      if (result && !result.ok) setServerError(result.message);
    } catch (error) {
      unstable_rethrow(error);
      setServerError(t('errors.generic'));
    }
  });

  const ids = {
    identifier: `login-${identifier}`,
    password: 'login-password',
    remember: 'login-remember',
  };
  const identifierError = (isTrainee ? errors.memberId : errors.email)?.message;

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      aria-labelledby="login-title"
      className="flex flex-col gap-lg"
    >
      {serverError ? <Alert tone="error">{serverError}</Alert> : null}

      {isTrainee ? (
        <Field
          id={ids.identifier}
          label={t('login.memberId')}
          helper={t('login.memberIdHelper')}
          error={identifierError}
        >
          <Input
            id={ids.identifier}
            autoComplete="username"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder={t('login.memberIdPlaceholder')}
            aria-required
            aria-invalid={identifierError ? true : undefined}
            aria-describedby={describedBy(ids.identifier, { helper: true, error: identifierError })}
            {...register('memberId')}
          />
        </Field>
      ) : (
        <Field id={ids.identifier} label={t('login.email')} error={identifierError}>
          <Input
            id={ids.identifier}
            type="email"
            inputMode="email"
            autoComplete="username"
            placeholder={t('login.emailPlaceholder')}
            aria-required
            aria-invalid={identifierError ? true : undefined}
            aria-describedby={describedBy(ids.identifier, { error: identifierError })}
            {...register('email')}
          />
        </Field>
      )}

      <Field id={ids.password} label={t('login.password')} error={errors.password?.message}>
        <PasswordInput
          id={ids.password}
          autoComplete="current-password"
          placeholder={t('login.passwordPlaceholder')}
          showLabel={t('showPassword')}
          hideLabel={t('hidePassword')}
          aria-required
          aria-invalid={errors.password ? true : undefined}
          aria-describedby={describedBy(ids.password, { error: errors.password })}
          {...register('password')}
        />
      </Field>

      <div className="flex flex-wrap items-center justify-between gap-sm">
        <Checkbox
          id={ids.remember}
          label={t('login.remember')}
          className="items-center"
          {...register('remember')}
        />
        <Link
          href={`/forgot-password?as=${toUrlValue(as)}`}
          className="inline-flex min-h-11 items-center rounded-sm text-label text-primary hover:underline focus-ring"
        >
          {t('login.forgot')}
        </Link>
      </div>

      <Button type="submit" fullWidth disabled={isSubmitting}>
        {isSubmitting ? t('login.submitting') : t('login.submit')}
      </Button>
    </form>
  );
}
