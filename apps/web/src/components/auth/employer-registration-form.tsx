'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  type EmployerRegistrationInput,
  employerRegistrationSchema,
  EmployerType,
  HONEYPOT_FIELD,
} from '@up-skills-hub/shared';
import { Building2, Clock, User } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type BaseSyntheticEvent, useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Alert } from '@/components/ui/alert';
import { Button, ButtonLink } from '@/components/ui/button';
import { ConsentField } from '@/components/applications/consent-field';
import { RadioCard } from '@/components/ui/checkbox';
import { describedBy, Field } from '@/components/ui/field';
import { Honeypot } from '@/components/ui/honeypot';
import { IconCircle } from '@/components/ui/icon-circle';
import { Input, Textarea } from '@/components/ui/input';

type Result = { ok: true } | { ok: false; message: string; field?: string };

/**
 * A2 "Register as an Employer" (FR-AUTH-05): creates a pending employer that
 * the Admin reviews. Shows the "under review" state after submitting.
 */
export function EmployerRegistrationForm({
  action,
}: {
  action: (input: unknown) => Promise<Result>;
}) {
  const t = useTranslations('Auth.register');
  const common = useTranslations('Common');
  const errorsT = useTranslations('Auth.errors');
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<EmployerRegistrationInput>({
    resolver: zodResolver(employerRegistrationSchema) as never,
    defaultValues: {
      accountType: EmployerType.COMPANY,
      name: '',
      contactPerson: '',
      email: '',
      phone: '',
      tin: '',
      companyWebsite: '',
      description: '',
    },
  });

  useEffect(() => {
    if (submittedEmail) reviewHeading.current?.focus();
  }, [submittedEmail]);

  const onSubmit = async (values: EmployerRegistrationInput, event?: BaseSyntheticEvent) => {
    const form = event?.target instanceof HTMLFormElement ? event.target : null;
    const honeypot = form ? new FormData(form).get(HONEYPOT_FIELD) : null;
    setServerError(null);
    try {
      const result = await action({
        ...values,
        [HONEYPOT_FIELD]: typeof honeypot === 'string' ? honeypot : '',
      });
      if (result.ok) setSubmittedEmail(values.email.trim().toLowerCase());
      else if (result.field === 'email') setError('email', { message: result.message });
      else setServerError(result.message);
    } catch {
      setServerError(errorsT('generic'));
    }
  };

  if (submittedEmail) {
    return (
      <div className="flex flex-col items-center gap-lg rounded-lg border border-outline bg-surface p-2xl text-center">
        <IconCircle size="lg">
          <Clock strokeWidth={1.75} aria-hidden />
        </IconCircle>
        <h1
          ref={reviewHeading}
          tabIndex={-1}
          className="rounded-sm text-h3 text-on-surface focus-ring"
        >
          {t('reviewTitle')}
        </h1>
        <p role="status" className="text-body-md text-on-surface-variant">
          {t.rich('reviewText', {
            email: submittedEmail,
            strong: (chunks) => <strong className="text-on-surface">{chunks}</strong>,
          })}
        </p>
        <ButtonLink href="/" fullWidth>
          {t('backToWebsite')}
        </ButtonLink>
      </div>
    );
  }

  const text = (
    name: 'name' | 'contactPerson' | 'email' | 'phone' | 'tin' | 'companyWebsite',
    options: {
      label: string;
      placeholder: string;
      required?: boolean;
      type?: string;
      inputMode?: 'email' | 'tel' | 'numeric' | 'url';
      autoComplete?: string;
      prefix?: string;
    },
  ) => {
    const id = `employer-${name}`;
    const error = errors[name]?.message;
    return (
      <Field
        id={id}
        label={options.label}
        required={options.required}
        optionalLabel={options.required ? undefined : common('optional')}
        error={error}
      >
        <Input
          id={id}
          type={options.type ?? 'text'}
          inputMode={options.inputMode}
          autoComplete={options.autoComplete}
          placeholder={options.placeholder}
          prefix={options.prefix}
          aria-required={options.required || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, { error })}
          {...register(name)}
        />
      </Field>
    );
  };

  return (
    <div className="flex flex-col gap-xl">
      <div className="flex flex-col gap-xs">
        <h1 className="text-h2-mobile text-on-surface lg:text-h2">{t('title')}</h1>
        <p className="text-body-md text-on-surface-variant">{t('intro')}</p>
        <p className="text-caption text-on-surface-variant">{common('requiredNote')}</p>
      </div>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="relative flex flex-col gap-lg">
        <Honeypot />
        {serverError ? <Alert tone="error">{serverError}</Alert> : null}
        <fieldset className="flex flex-col gap-sm">
          <legend className="mb-sm text-label text-on-surface">{t('accountType')}</legend>
          <div className="grid grid-cols-1 gap-md sm:grid-cols-2">
            <RadioCard
              id="employer-type-company"
              value={EmployerType.COMPANY}
              label={
                <span className="inline-flex items-center gap-sm">
                  <Building2 className="size-5 text-primary" strokeWidth={1.75} aria-hidden />
                  {t('company')}
                </span>
              }
              description={t('companyHint')}
              {...register('accountType')}
            />
            <RadioCard
              id="employer-type-individual"
              value={EmployerType.INDIVIDUAL}
              label={
                <span className="inline-flex items-center gap-sm">
                  <User className="size-5 text-primary" strokeWidth={1.75} aria-hidden />
                  {t('individual')}
                </span>
              }
              description={t('individualHint')}
              {...register('accountType')}
            />
          </div>
        </fieldset>
        <div className="grid grid-cols-1 gap-lg sm:grid-cols-2">
          {text('name', {
            label: t('name'),
            placeholder: t('namePlaceholder'),
            required: true,
            autoComplete: 'organization',
          })}
          {text('contactPerson', {
            label: t('contactPerson'),
            placeholder: t('contactPersonPlaceholder'),
            required: true,
            autoComplete: 'name',
          })}
        </div>
        <div className="grid grid-cols-1 gap-lg sm:grid-cols-2">
          {text('email', {
            label: t('email'),
            placeholder: t('emailPlaceholder'),
            required: true,
            type: 'email',
            inputMode: 'email',
            autoComplete: 'email',
          })}
          {text('phone', {
            label: t('phone'),
            placeholder: t('phonePlaceholder'),
            required: true,
            type: 'tel',
            inputMode: 'tel',
            autoComplete: 'tel-national',
            prefix: '+250',
          })}
        </div>
        <div className="grid grid-cols-1 gap-lg sm:grid-cols-2">
          {text('tin', { label: t('tin'), placeholder: t('tinPlaceholder'), inputMode: 'numeric' })}
          {text('companyWebsite', {
            label: t('website'),
            placeholder: t('websitePlaceholder'),
            type: 'url',
            inputMode: 'url',
            autoComplete: 'url',
          })}
        </div>
        <Field
          id="employer-description"
          label={t('description')}
          required
          error={errors.description?.message}
        >
          <Textarea
            id="employer-description"
            rows={3}
            placeholder={t('descriptionPlaceholder')}
            aria-required
            aria-invalid={errors.description ? true : undefined}
            aria-describedby={describedBy('employer-description', { error: errors.description })}
            {...register('description')}
          />
        </Field>
        <ConsentField
          id="employer-consent"
          label={t('consent')}
          error={errors.consent?.message}
          {...register('consent')}
        />
        <Button type="submit" fullWidth disabled={isSubmitting}>
          {isSubmitting ? common('sending') : t('submit')}
        </Button>
      </form>
    </div>
  );
}
