'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { HONEYPOT_FIELD, serviceRequestSchema } from '@up-skills-hub/shared';
import { CircleCheck } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { type BaseSyntheticEvent, useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { type z } from 'zod';
import { Alert } from '@/components/ui/alert';
import { Checkbox } from '@/components/ui/checkbox';
import { describedBy, Field } from '@/components/ui/field';
import { Honeypot } from '@/components/ui/honeypot';
import { IconCircle } from '@/components/ui/icon-circle';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';

export const REQUEST_SERVICE_FORM_ID = 'request-service-form';

export type RequestServiceAction = (
  input: Record<string, unknown>,
) => Promise<{ ok: true } | { ok: false; message: string }>;

type FormInput = z.input<typeof serviceRequestSchema>;
type FormOutput = z.output<typeof serviceRequestSchema>;

/** "1,200,000" or "1 200 000 RWF" → 1200000; empty → undefined; anything else → NaN (invalid). */
export function parseBudget(value: unknown): number | undefined {
  const text = String(value ?? '')
    .replace(/rwf/i, '')
    .replace(/[\s,]/g, '');
  if (text === '') return undefined;
  return /^\d+$/.test(text) ? Number(text) : Number.NaN;
}

/**
 * The FR-SRV-02 form inside the request dialog: React Hook Form with the
 * shared schema, consent (Rwanda Law N° 058/2021) and a honeypot. The submit
 * button sits in the dialog footer and targets this form by id, so the form
 * reports its state up for the button's pending label.
 */
export function RequestServiceForm({
  services,
  selectedSlug,
  action,
  onStateChange,
}: {
  services: { slug: string; name: string }[];
  selectedSlug: string;
  action: RequestServiceAction;
  onStateChange: (state: 'idle' | 'pending' | 'success') => void;
}) {
  const t = useTranslations('ServiceRequest');
  const tCommon = useTranslations('Common');
  const successRef = useRef<HTMLHeadingElement>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [sentService, setSentService] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(serviceRequestSchema),
    defaultValues: {
      fullName: '',
      organisation: '',
      phone: '',
      email: '',
      serviceSlug: selectedSlug,
      description: '',
      budget: undefined,
      consent: false as unknown as true,
    },
  });

  useEffect(() => {
    if (sentService !== null) successRef.current?.focus();
  }, [sentService]);

  const onSubmit = async (values: FormOutput, event?: BaseSyntheticEvent) => {
    setServerError(null);
    onStateChange('pending');
    const form = event?.target;
    const honeypot =
      form instanceof HTMLFormElement ? form.elements.namedItem(HONEYPOT_FIELD) : null;
    try {
      const result = await action({
        ...values,
        organisation: values.organisation || undefined,
        [HONEYPOT_FIELD]: honeypot instanceof HTMLInputElement ? honeypot.value : '',
      });
      if (result.ok) {
        setSentService(services.find((s) => s.slug === values.serviceSlug)?.name ?? '');
        onStateChange('success');
        return;
      }
      setServerError(result.message);
    } catch {
      setServerError(tCommon('formError'));
    }
    onStateChange('idle');
  };

  if (sentService !== null) {
    return (
      <div className="flex flex-col items-center gap-md py-xl text-center" role="status">
        <IconCircle size="lg" tone="success">
          <CircleCheck strokeWidth={1.75} aria-hidden />
        </IconCircle>
        <h3
          ref={successRef}
          tabIndex={-1}
          className="text-h3 text-on-surface focus-ring rounded-sm"
        >
          {t('success.title')}
        </h3>
        <p className="max-w-prose text-body-md text-on-surface-variant">
          {t('success.text', { service: sentService })}
        </p>
      </div>
    );
  }

  const ids = {
    fullName: 'request-full-name',
    organisation: 'request-organisation',
    phone: 'request-phone',
    email: 'request-email',
    service: 'request-service',
    description: 'request-description',
    budget: 'request-budget',
    consent: 'request-consent',
  };
  const budgetError = errors.budget ? t('errors.budget') : undefined;

  return (
    <form
      id={REQUEST_SERVICE_FORM_ID}
      noValidate
      onSubmit={handleSubmit(onSubmit)}
      aria-busy={isSubmitting}
      className="relative flex flex-col gap-lg"
    >
      <p className="text-caption text-on-surface-variant">{tCommon('requiredNote')}</p>
      {serverError ? <Alert tone="error">{serverError}</Alert> : null}

      <div className="grid grid-cols-1 gap-lg sm:grid-cols-2">
        <Field
          id={ids.fullName}
          label={t('fields.fullName')}
          required
          error={errors.fullName?.message}
        >
          <Input
            id={ids.fullName}
            autoComplete="name"
            aria-required
            aria-invalid={!!errors.fullName}
            aria-describedby={describedBy(ids.fullName, { error: errors.fullName })}
            {...register('fullName')}
          />
        </Field>
        <Field
          id={ids.organisation}
          label={t('fields.organisation')}
          optionalLabel={tCommon('optional')}
          error={errors.organisation?.message}
        >
          <Input
            id={ids.organisation}
            autoComplete="organization"
            placeholder={t('fields.organisationPlaceholder')}
            aria-invalid={!!errors.organisation}
            aria-describedby={describedBy(ids.organisation, { error: errors.organisation })}
            {...register('organisation')}
          />
        </Field>
      </div>

      <div className="grid grid-cols-1 gap-lg sm:grid-cols-2">
        <Field id={ids.phone} label={t('fields.phone')} required error={errors.phone?.message}>
          <Input
            id={ids.phone}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder={t('fields.phonePlaceholder')}
            aria-required
            aria-invalid={!!errors.phone}
            aria-describedby={describedBy(ids.phone, { error: errors.phone })}
            className="tabular-nums"
            {...register('phone')}
          />
        </Field>
        <Field id={ids.email} label={t('fields.email')} required error={errors.email?.message}>
          <Input
            id={ids.email}
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder={t('fields.emailPlaceholder')}
            aria-required
            aria-invalid={!!errors.email}
            aria-describedby={describedBy(ids.email, { error: errors.email })}
            {...register('email')}
          />
        </Field>
      </div>

      <Field
        id={ids.service}
        label={t('fields.service')}
        required
        error={errors.serviceSlug?.message}
      >
        <Select
          id={ids.service}
          aria-required
          aria-invalid={!!errors.serviceSlug}
          aria-describedby={describedBy(ids.service, { error: errors.serviceSlug })}
          {...register('serviceSlug')}
        >
          <option value="" disabled>
            {t('fields.servicePlaceholder')}
          </option>
          {services.map((service) => (
            <option key={service.slug} value={service.slug}>
              {service.name}
            </option>
          ))}
        </Select>
      </Field>

      <Field
        id={ids.description}
        label={t('fields.description')}
        required
        error={errors.description?.message}
      >
        <Textarea
          id={ids.description}
          rows={4}
          placeholder={t('fields.descriptionPlaceholder')}
          aria-required
          aria-invalid={!!errors.description}
          aria-describedby={describedBy(ids.description, { error: errors.description })}
          {...register('description')}
        />
      </Field>

      <Field
        id={ids.budget}
        label={t('fields.budget')}
        optionalLabel={tCommon('optional')}
        helper={t('fields.budgetHelper')}
        error={budgetError}
      >
        <Input
          id={ids.budget}
          inputMode="numeric"
          suffix="RWF"
          aria-invalid={!!budgetError}
          aria-describedby={describedBy(ids.budget, { helper: true, error: budgetError })}
          className="tabular-nums"
          {...register('budget', { setValueAs: parseBudget })}
        />
      </Field>

      <div className="flex flex-col gap-xs">
        <Checkbox
          id={ids.consent}
          aria-required
          aria-invalid={!!errors.consent}
          aria-describedby={describedBy(ids.consent, { error: errors.consent })}
          label={t.rich('consent', {
            link: (chunks) => (
              <Link
                href="/privacy"
                target="_blank"
                className="rounded-sm text-primary underline hover:text-primary-hover focus-ring"
              >
                {chunks}
              </Link>
            ),
          })}
          {...register('consent')}
        />
        {errors.consent ? (
          <p id={`${ids.consent}-error`} className="text-caption text-error">
            {errors.consent.message}
          </p>
        ) : null}
      </div>

      <Honeypot />
    </form>
  );
}
