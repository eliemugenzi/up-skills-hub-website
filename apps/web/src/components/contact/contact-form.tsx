'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  type ContactMessageInput,
  contactMessageSchema,
  HONEYPOT_FIELD,
} from '@up-skills-hub/shared';
import { CircleCheck } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { describedBy, Field } from '@/components/ui/field';
import { Honeypot } from '@/components/ui/honeypot';
import { IconCircle } from '@/components/ui/icon-circle';
import { Input, Textarea } from '@/components/ui/input';

type Result = { ok: true } | { ok: false; message: string };
type SendAction = (input: unknown) => Promise<Result>;

const ID = 'contact';

/**
 * FR-CNT-02 contact form: name, email, optional phone, subject and message,
 * a consent checkbox (Rwanda Law N° 058/2021) and a honeypot. Validated with
 * the shared schema here and again in the server action.
 */
export function ContactForm({ action }: { action: SendAction }) {
  const t = useTranslations('Contact.form');
  const common = useTranslations('Common');
  const [status, setStatus] = useState<'idle' | 'sent'>('idle');
  const [serverError, setServerError] = useState<string | null>(null);
  const successRef = useRef<HTMLHeadingElement>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(contactMessageSchema),
    defaultValues: { fullName: '', email: '', subject: '', message: '' },
  });

  useEffect(() => {
    if (status === 'sent') successRef.current?.focus();
  }, [status]);

  const onSubmit = async (values: ContactMessageInput, event?: React.BaseSyntheticEvent) => {
    // The honeypot is not part of the schema, so read it from the form itself.
    const form = event?.target instanceof HTMLFormElement ? event.target : null;
    const honeypot = form ? new FormData(form).get(HONEYPOT_FIELD) : null;
    setServerError(null);
    try {
      const result = await action({
        ...values,
        [HONEYPOT_FIELD]: typeof honeypot === 'string' ? honeypot : '',
      });
      if (result.ok) {
        reset();
        setStatus('sent');
      } else {
        setServerError(result.message);
      }
    } catch {
      setServerError(common('formError'));
    }
  };

  if (status === 'sent') {
    return (
      <div className="flex flex-col items-start gap-lg">
        <IconCircle tone="success">
          <CircleCheck strokeWidth={1.75} aria-hidden />
        </IconCircle>
        <h2
          ref={successRef}
          tabIndex={-1}
          className="text-h3 text-on-surface focus-ring rounded-sm"
        >
          {t('successTitle')}
        </h2>
        <p role="status" className="text-body-md text-on-surface-variant">
          {t('successText')}
        </p>
        <Button variant="secondary" onClick={() => setStatus('idle')}>
          {t('sendAnother')}
        </Button>
      </div>
    );
  }

  const ids = {
    fullName: `${ID}-fullName`,
    email: `${ID}-email`,
    phone: `${ID}-phone`,
    subject: `${ID}-subject`,
    message: `${ID}-message`,
    consent: `${ID}-consent`,
  };

  return (
    <div className="flex flex-col gap-xl">
      <div className="flex flex-col gap-xs">
        <h2 className="text-h3 text-on-surface">{t('title')}</h2>
        <p className="text-body-sm text-on-surface-variant">{t('intro')}</p>
        <p className="text-caption text-on-surface-variant">{common('requiredNote')}</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="relative flex flex-col gap-lg">
        <Honeypot />
        <div className="grid grid-cols-1 gap-lg sm:grid-cols-2">
          <Field id={ids.fullName} label={t('fullName')} required error={errors.fullName?.message}>
            <Input
              id={ids.fullName}
              autoComplete="name"
              placeholder={t('fullNamePlaceholder')}
              aria-required
              aria-invalid={errors.fullName ? true : undefined}
              aria-describedby={describedBy(ids.fullName, { error: errors.fullName })}
              {...register('fullName')}
            />
          </Field>
          <Field id={ids.email} label={t('email')} required error={errors.email?.message}>
            <Input
              id={ids.email}
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder={t('emailPlaceholder')}
              aria-required
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={describedBy(ids.email, { error: errors.email })}
              {...register('email')}
            />
          </Field>
        </div>
        <div className="grid grid-cols-1 gap-lg sm:grid-cols-2">
          <Field
            id={ids.phone}
            label={t('phone')}
            optionalLabel={common('optional')}
            error={errors.phone?.message}
          >
            <Input
              id={ids.phone}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder={t('phonePlaceholder')}
              aria-invalid={errors.phone ? true : undefined}
              aria-describedby={describedBy(ids.phone, { error: errors.phone })}
              {...register('phone', {
                // An empty optional field means "no phone", not an invalid one.
                setValueAs: (value: string) => (value.trim() === '' ? undefined : value),
              })}
            />
          </Field>
          <Field id={ids.subject} label={t('subject')} required error={errors.subject?.message}>
            <Input
              id={ids.subject}
              placeholder={t('subjectPlaceholder')}
              aria-required
              aria-invalid={errors.subject ? true : undefined}
              aria-describedby={describedBy(ids.subject, { error: errors.subject })}
              {...register('subject')}
            />
          </Field>
        </div>
        <Field id={ids.message} label={t('message')} required error={errors.message?.message}>
          <Textarea
            id={ids.message}
            placeholder={t('messagePlaceholder')}
            aria-required
            aria-invalid={errors.message ? true : undefined}
            aria-describedby={describedBy(ids.message, { error: errors.message })}
            {...register('message')}
          />
        </Field>

        <div className="flex flex-col gap-xs">
          <Checkbox
            id={ids.consent}
            aria-required
            aria-invalid={errors.consent ? true : undefined}
            aria-describedby={describedBy(ids.consent, { error: errors.consent })}
            label={
              <>
                {t('consent')}{' '}
                <Link
                  href="/privacy"
                  className="rounded-sm text-primary underline underline-offset-2 focus-ring"
                >
                  {t('privacyLink')}
                </Link>
                .
                <span className="text-error" aria-hidden>
                  {' '}
                  *
                </span>
              </>
            }
            {...register('consent')}
          />
          {errors.consent ? (
            <p id={`${ids.consent}-error`} className="text-caption text-error">
              {errors.consent.message}
            </p>
          ) : null}
        </div>

        {serverError ? <Alert tone="error">{serverError}</Alert> : null}

        <Button type="submit" disabled={isSubmitting} className="self-start px-2xl">
          {isSubmitting ? common('sending') : t('submit')}
        </Button>
      </form>
    </div>
  );
}
