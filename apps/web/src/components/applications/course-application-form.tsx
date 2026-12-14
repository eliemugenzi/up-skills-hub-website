'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  type Course,
  EDUCATION_LEVELS,
  courseApplicationSchema,
  formatRwf,
} from '@up-skills-hub/shared';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { type BaseSyntheticEvent, useState } from 'react';
import { type FieldErrors, useForm } from 'react-hook-form';
import { type z } from 'zod';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, ButtonLink } from '@/components/ui/button';
import { RadioCard } from '@/components/ui/checkbox';
import { Field, describedBy } from '@/components/ui/field';
import { Honeypot } from '@/components/ui/honeypot';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { type ApplicationActionResult } from './action-result';
import { ApplicationSuccess } from './application-success';
import { ConsentField } from './consent-field';
import { readHoneypot } from './honeypot-value';

type FormInput = z.input<typeof courseApplicationSchema>;
type FormOutput = z.output<typeof courseApplicationSchema>;

export type ApplicationCourse = Pick<
  Course,
  'slug' | 'name' | 'duration' | 'modes' | 'price' | 'schedule'
>;

/**
 * P4 course application (FR-CRD-05). The course comes from the URL, so it is
 * shown, not chosen; the applicant picks one of the modes it offers and sees
 * that mode's fee. On success the confirmation replaces the form.
 */
export function CourseApplicationForm({
  course,
  initialMode,
  action,
}: {
  course: ApplicationCourse;
  /** Mode chosen on the course page (`?mode=`), if the course offers it. */
  initialMode?: ApplicationCourse['modes'][number];
  action: (input: FormInput & { website?: string }) => Promise<ApplicationActionResult>;
}) {
  const t = useTranslations('CourseApplication');
  const common = useTranslations('Common');
  const [status, setStatus] = useState<'idle' | 'invalid' | 'failed'>('idle');
  const [sentTo, setSentTo] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(courseApplicationSchema),
    defaultValues: {
      fullName: '',
      phone: '',
      email: '',
      courseSlug: course.slug,
      mode: course.modes.length === 1 ? course.modes[0] : initialMode,
      preferredStart: '',
      educationLevel: '' as FormInput['educationLevel'],
      message: '',
    },
  });

  async function onSubmit(values: FormOutput, event?: BaseSyntheticEvent) {
    setStatus('idle');
    try {
      const result = await action({ ...values, website: readHoneypot(event) });
      if (result.ok) setSentTo(values.email);
      else setStatus(result.reason);
    } catch {
      setStatus('failed');
    }
  }

  if (sentTo) {
    return (
      <ApplicationSuccess
        title={t('success.title')}
        text={t('success.text', { email: sentTo })}
        nextTitle={t('success.nextTitle')}
        steps={(['call', 'onboarding', 'start'] as const).map((key) => ({
          title: t(`success.steps.${key}.title`),
          text: t(`success.steps.${key}.text`),
        }))}
        actions={
          <>
            <ButtonLink href="/courses" variant="secondary">
              {t('success.moreCourses')}
            </ButtonLink>
            <ButtonLink href="/" variant="ghost">
              {t('success.home')}
            </ButtonLink>
          </>
        }
      />
    );
  }

  const error = (name: keyof FieldErrors<FormInput>) => errors[name]?.message;
  const aria = (id: string, message: unknown) => ({
    'aria-invalid': message ? true : undefined,
    'aria-describedby': describedBy(id, { error: message }),
  });

  return (
    <>
      <header className="flex flex-col gap-md border-b border-outline pb-xl">
        <div className="flex flex-wrap items-center justify-between gap-md">
          <h1 className="text-h2-mobile text-balance text-on-surface lg:text-h2">
            {t('title', { course: course.name })}
          </h1>
          <Badge tone="skill">{course.name}</Badge>
        </div>
        <p className="text-body-sm text-on-surface-variant">{t('intro')}</p>
        <p className="flex flex-wrap items-center gap-x-lg gap-y-xs text-caption text-on-surface-variant">
          <span>{t('duration', { duration: course.duration })}</span>
          <Link
            href="/courses"
            className="inline-flex min-h-11 items-center rounded-sm text-label text-primary underline focus-ring"
          >
            {t('changeCourse')}
          </Link>
        </p>
      </header>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="relative flex flex-col gap-xl">
        <p className="text-caption text-on-surface-variant">{common('requiredNote')}</p>
        <Honeypot />
        <input type="hidden" {...register('courseSlug')} />

        <Field id="fullName" label={t('fields.fullName')} required error={error('fullName')}>
          <Input
            id="fullName"
            autoComplete="name"
            placeholder={t('fields.fullNamePlaceholder')}
            aria-required
            {...aria('fullName', error('fullName'))}
            {...register('fullName')}
          />
        </Field>

        <Field id="phone" label={t('fields.phone')} required error={error('phone')}>
          <Input
            id="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            prefix="+250"
            placeholder={t('fields.phonePlaceholder')}
            aria-required
            {...aria('phone', error('phone'))}
            {...register('phone')}
          />
        </Field>

        <Field id="email" label={t('fields.email')} required error={error('email')}>
          <Input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder={t('fields.emailPlaceholder')}
            aria-required
            {...aria('email', error('email'))}
            {...register('email')}
          />
        </Field>

        <fieldset
          className="flex flex-col gap-sm"
          aria-describedby={errors.mode ? 'mode-error' : undefined}
        >
          <legend className="mb-xs text-label text-on-surface">
            {t('fields.mode')}
            <span className="text-error" aria-hidden>
              {' '}
              *
            </span>
          </legend>
          <div className="grid grid-cols-1 gap-md sm:grid-cols-2">
            {course.modes.map((mode) => {
              const slot = course.schedule.find((s) => s.mode === mode);
              const fee = course.price[mode];
              return (
                <RadioCard
                  key={mode}
                  id={`mode-${mode}`}
                  value={mode}
                  label={common(`modes.${mode}`)}
                  description={
                    <>
                      {slot ? (
                        <span className="block">
                          {[slot.days, slot.time, slot.location].filter(Boolean).join(' · ')}
                        </span>
                      ) : null}
                      {fee !== null ? (
                        <span className="block text-label text-on-surface tabular-nums">
                          {t('modeFee', { fee: formatRwf(fee) })}
                        </span>
                      ) : null}
                    </>
                  }
                  aria-invalid={errors.mode ? true : undefined}
                  {...register('mode')}
                />
              );
            })}
          </div>
          {errors.mode ? (
            <p id="mode-error" className="text-caption text-error">
              {t('fields.modeError')}
            </p>
          ) : null}
        </fieldset>

        <div className="grid grid-cols-1 gap-xl sm:grid-cols-2">
          <Field
            id="preferredStart"
            label={t('fields.preferredStart')}
            required
            error={error('preferredStart')}
          >
            <Input
              id="preferredStart"
              type="date"
              aria-required
              {...aria('preferredStart', error('preferredStart'))}
              {...register('preferredStart')}
            />
          </Field>

          <Field
            id="educationLevel"
            label={t('fields.educationLevel')}
            required
            error={error('educationLevel')}
          >
            <Select
              id="educationLevel"
              aria-required
              {...aria('educationLevel', error('educationLevel'))}
              {...register('educationLevel')}
            >
              <option value="" disabled>
                {t('fields.educationPlaceholder')}
              </option>
              {EDUCATION_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {t(`education.${level}`)}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field
          id="message"
          label={t('fields.message')}
          optionalLabel={common('optional')}
          error={error('message')}
        >
          <Textarea
            id="message"
            rows={3}
            maxLength={1000}
            placeholder={t('fields.messagePlaceholder')}
            {...aria('message', error('message'))}
            {...register('message')}
          />
        </Field>

        <ConsentField
          id="consent"
          label={t.rich('consent', {
            link: (chunks) => (
              <Link href="/privacy" className="rounded-sm text-primary underline focus-ring">
                {chunks}
              </Link>
            ),
          })}
          error={error('consent')}
          {...register('consent')}
        />

        {status !== 'idle' ? (
          <Alert tone="error">
            {status === 'invalid' ? t('invalidError') : common('formError')}
          </Alert>
        ) : null}

        <Button type="submit" fullWidth disabled={isSubmitting}>
          {isSubmitting ? common('sending') : t('submit')}
        </Button>
      </form>
    </>
  );
}
