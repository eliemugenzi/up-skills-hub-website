'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ADMIN_CODE_LENGTH, adminLoginSchema, adminVerifySchema } from '@up-skills-hub/shared';
import { unstable_rethrow } from 'next/navigation';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { CodeInput } from '@/components/ui/code-input';
import { describedBy, Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';

type Failure = { ok: false; message: string; field?: string };
type Challenge = { challengeId: string; maskedEmail: string; expiresInMinutes: number };

/**
 * A1 staff login with an emailed code (FR-AUTH-09). Step 1 checks the email
 * and password and emails a 6-digit code; step 2 takes the code. The export
 * showed the three fields in one form; the code only exists once the
 * password was right, so it is a second step.
 */
export function StaffLoginForm({
  start,
  verify,
  next,
}: {
  start: (input: unknown, next?: string) => Promise<({ ok: true } & Challenge) | Failure>;
  verify: (input: unknown, next?: string) => Promise<Failure>;
  next?: string;
}) {
  const t = useTranslations('Auth');
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const codeHeading = useRef<HTMLHeadingElement>(null);
  const codeFormRef = useRef<HTMLFormElement>(null);

  const credentials = useForm({
    resolver: zodResolver(adminLoginSchema),
    defaultValues: { email: '', password: '' },
  });
  const codeForm = useForm({
    resolver: zodResolver(adminVerifySchema),
    defaultValues: { challengeId: '', code: '' },
  });

  useEffect(() => {
    if (challenge) codeHeading.current?.focus();
  }, [challenge]);

  const onCredentials = credentials.handleSubmit(async (values) => {
    setServerError(null);
    try {
      const result = await start(values, next);
      if (result.ok) {
        codeForm.reset({ challengeId: result.challengeId, code: '' });
        setChallenge(result);
      } else {
        setServerError(result.message);
      }
    } catch (error) {
      unstable_rethrow(error);
      setServerError(t('errors.generic'));
    }
  });

  const onCode = codeForm.handleSubmit(async (values) => {
    setServerError(null);
    try {
      const result = await verify(values, next);
      if (result && !result.ok) {
        if (result.field === 'code') {
          // Empty the boxes so the right code can be typed straight away.
          codeForm.setValue('code', '');
          codeForm.setError('code', { message: result.message }, { shouldFocus: true });
        } else setServerError(result.message);
      }
    } catch (error) {
      unstable_rethrow(error);
      setServerError(t('errors.generic'));
    }
  });

  if (challenge) {
    const codeError = codeForm.formState.errors.code?.message;
    return (
      <form ref={codeFormRef} onSubmit={onCode} noValidate className="flex flex-col gap-lg">
        <div className="flex flex-col gap-xs">
          <h1
            ref={codeHeading}
            tabIndex={-1}
            className="rounded-sm text-h3 text-on-surface focus-ring"
          >
            {t('staff.codeTitle')}
          </h1>
          <p className="text-body-sm text-on-surface-variant">
            {t('staff.codeSent', {
              email: challenge.maskedEmail,
              minutes: challenge.expiresInMinutes,
            })}
          </p>
        </div>
        {serverError ? <Alert tone="error">{serverError}</Alert> : null}
        <Field id="staff-code" label={t('staff.code')} error={codeError}>
          <Controller
            control={codeForm.control}
            name="code"
            render={({ field }) => (
              <CodeInput
                id="staff-code"
                ref={field.ref}
                name={field.name}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                length={ADMIN_CODE_LENGTH}
                // The last digit sends the form; the button stays for keyboard users.
                onComplete={() => {
                  if (!codeForm.formState.isSubmitting) codeFormRef.current?.requestSubmit();
                }}
                aria-required
                aria-invalid={codeError ? true : undefined}
                aria-describedby={describedBy('staff-code', { error: codeError })}
              />
            )}
          />
        </Field>
        <Button type="submit" fullWidth disabled={codeForm.formState.isSubmitting}>
          {codeForm.formState.isSubmitting ? t('staff.verifying') : t('staff.verify')}
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            setChallenge(null);
            setServerError(null);
          }}
        >
          {t('staff.useAnother')}
        </Button>
      </form>
    );
  }

  const { errors, isSubmitting } = credentials.formState;
  return (
    <form onSubmit={onCredentials} noValidate className="flex flex-col gap-lg">
      <h1 className="text-h3 text-on-surface">{t('staff.title')}</h1>
      {serverError ? <Alert tone="error">{serverError}</Alert> : null}
      <Field id="staff-email" label={t('staff.email')} error={errors.email?.message}>
        <Input
          id="staff-email"
          type="email"
          inputMode="email"
          autoComplete="username"
          placeholder={t('staff.emailPlaceholder')}
          aria-required
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={describedBy('staff-email', { error: errors.email })}
          {...credentials.register('email')}
        />
      </Field>
      <Field id="staff-password" label={t('staff.password')} error={errors.password?.message}>
        <PasswordInput
          id="staff-password"
          autoComplete="current-password"
          placeholder={t('login.passwordPlaceholder')}
          showLabel={t('showPassword')}
          hideLabel={t('hidePassword')}
          aria-required
          aria-invalid={errors.password ? true : undefined}
          aria-describedby={describedBy('staff-password', { error: errors.password })}
          {...credentials.register('password')}
        />
      </Field>
      <Link
        href="/forgot-password?as=staff"
        className="-mt-sm inline-flex min-h-11 items-center self-end rounded-sm text-label text-primary hover:underline focus-ring"
      >
        {t('login.forgot')}
      </Link>
      <Button type="submit" fullWidth disabled={isSubmitting}>
        {isSubmitting ? t('login.submitting') : t('staff.submit')}
      </Button>
    </form>
  );
}
