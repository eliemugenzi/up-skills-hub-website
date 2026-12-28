'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  type CourseMode,
  createTraineeSchema,
  INTERNSHIP_TRACKS,
  type InternshipTrack,
} from '@up-skills-hub/shared';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { createTraineeAction } from '@/app/admin/trainees/actions';
import {
  orderedModes,
  type PickerChoice,
  type PickerProgram,
  ProgramPicker,
} from '@/components/applications/program-picker';
import { Alert } from '@/components/ui/alert';
import { Button, buttonVariants } from '@/components/ui/button';
import { RadioCard } from '@/components/ui/checkbox';
import { describedBy, Field, FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Select } from '@/components/ui/select';

export type LanguageChoice = { slug: string; name: string; modes: CourseMode[] };

type FormValues = {
  fullName: string;
  email: string;
  phone: string;
  academicInternship: boolean;
  internshipTrack: InternshipTrack | null;
  programs: PickerChoice[];
  languageSlug: string;
  languageMode?: CourseMode;
};

const EMPTY: FormValues = {
  fullName: '',
  email: '',
  phone: '',
  academicInternship: false,
  internshipTrack: null,
  programs: [],
  languageSlug: '',
  languageMode: undefined,
};

/**
 * "Manual": an account for someone who signed up in person or by phone. The
 * same program rules as the website form, checked with the shared schema
 * here and again by the API.
 */
export function CreateManual({
  programs,
  languages,
  campus,
  onCancel,
}: {
  programs: PickerProgram[];
  languages: LanguageChoice[];
  campus: string;
  onCancel: () => void;
}) {
  const t = useTranslations('AdminTrainees');
  const common = useTranslations('Common');
  const [serverError, setServerError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ id: string; memberId: string; email: string } | null>(
    null,
  );
  const form = useForm<FormValues>({
    resolver: zodResolver(createTraineeSchema) as never,
    defaultValues: EMPTY,
  });
  const { control, register, setValue, getValues, clearErrors, formState, setError, reset } = form;
  const { errors, isSubmitting } = formState;
  const intern = useWatch({ control, name: 'academicInternship' });
  const chosenPrograms = useWatch({ control, name: 'programs' });
  const languageSlug = useWatch({ control, name: 'languageSlug' });
  const language = languages.find((item) => item.slug === languageSlug);

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null);
    const result = await createTraineeAction({
      ...values,
      internshipTrack: values.academicInternship ? values.internshipTrack : null,
      languageMode: values.languageSlug ? values.languageMode : undefined,
    });
    if (result.ok) {
      setCreated({ ...result.data, email: values.email.trim().toLowerCase() });
      reset(EMPTY);
      return;
    }
    const fields = Object.entries(result.fieldErrors ?? {});
    for (const [field, message] of fields) {
      setError(field as keyof FormValues, { message });
    }
    if (!fields.length) setServerError(result.message);
  });

  if (created) {
    return (
      <div className="flex flex-col gap-lg">
        <Alert tone="success">
          <span role="status">
            {t('create.created', { memberId: created.memberId, email: created.email })}
          </span>
        </Alert>
        <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" onClick={() => setCreated(null)}>
            {t('create.createAnother')}
          </Button>
          <Link
            href={`/admin/trainees/${created.id}`}
            className={buttonVariants({ variant: 'primary' })}
          >
            {t('create.viewAccount')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-xl">
      {serverError ? <Alert tone="error">{serverError}</Alert> : null}
      <Field
        id="manual-name"
        label={t('create.fullName')}
        error={errors.fullName?.message}
        required
      >
        <Input
          id="manual-name"
          autoComplete="off"
          aria-invalid={errors.fullName ? true : undefined}
          aria-describedby={describedBy('manual-name', { error: errors.fullName })}
          {...register('fullName')}
        />
      </Field>
      <div className="grid gap-xl sm:grid-cols-2">
        <Field id="manual-email" label={t('create.email')} error={errors.email?.message} required>
          <Input
            id="manual-email"
            type="email"
            autoComplete="off"
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={describedBy('manual-email', { error: errors.email })}
            {...register('email')}
          />
        </Field>
        <Field
          id="manual-phone"
          label={t('create.phone')}
          helper={t('create.phoneHelp')}
          error={errors.phone?.message}
          required
        >
          <Input
            id="manual-phone"
            type="tel"
            autoComplete="off"
            aria-invalid={errors.phone ? true : undefined}
            aria-describedby={describedBy('manual-phone', { helper: true, error: errors.phone })}
            {...register('phone')}
          />
        </Field>
      </div>

      <fieldset className="flex flex-col gap-sm">
        <legend className="mb-xs text-label text-on-surface">{t('create.kindLegend')}</legend>
        <div className="grid gap-sm sm:grid-cols-2">
          <RadioCard
            id="manual-kind-trainee"
            name="manual-kind"
            label={t('create.kindTrainee')}
            description={t('create.kindTraineeHelp')}
            checked={!intern}
            onChange={() => setValue('academicInternship', false)}
          />
          <RadioCard
            id="manual-kind-intern"
            name="manual-kind"
            label={t('create.kindIntern')}
            description={t('create.kindInternHelp')}
            checked={intern}
            onChange={() => {
              setValue('academicInternship', true);
              clearErrors('programs');
            }}
          />
        </div>
      </fieldset>

      {intern ? (
        <Field
          id="manual-internship-track"
          label={t('create.internshipArea')}
          required
          error={errors.internshipTrack?.message}
          className="sm:w-96"
        >
          <Select
            id="manual-internship-track"
            defaultValue=""
            aria-invalid={errors.internshipTrack ? true : undefined}
            aria-describedby={describedBy('manual-internship-track', {
              error: errors.internshipTrack,
            })}
            aria-required
            {...register('internshipTrack', {
              setValueAs: (value: string | null) => value || null,
              onChange: () => clearErrors('internshipTrack'),
            })}
          >
            <option value="" disabled>
              {t('create.internshipAreaPlaceholder')}
            </option>
            {INTERNSHIP_TRACKS.map((track) => (
              <option key={track} value={track}>
                {common(`internshipTracks.${track}`)} ({track})
              </option>
            ))}
          </Select>
        </Field>
      ) : null}

      <ProgramPicker
        programs={programs}
        selected={chosenPrograms}
        onChange={(choices) => {
          setValue('programs', choices, { shouldValidate: Boolean(errors.programs) });
          if (choices.length) clearErrors('programs');
        }}
        error={errors.programs?.message ?? errors.programs?.root?.message}
        modeErrors={chosenPrograms.map((_, index) =>
          errors.programs?.[index]?.mode ? t('create.modeMissing') : undefined,
        )}
        campus={campus}
      />

      {languages.length ? (
        <Field id="manual-language" label={t('create.language')} optionalLabel={common('optional')}>
          <Select
            id="manual-language"
            {...register('languageSlug', {
              onChange: (event: { target: { value: string } }) => {
                const next = languages.find((item) => item.slug === event.target.value);
                const current = getValues('languageMode');
                if (!next || !current || !next.modes.includes(current)) {
                  setValue('languageMode', next?.modes.length === 1 ? next.modes[0] : undefined);
                }
                clearErrors(['languageMode', 'programs']);
              },
            })}
          >
            <option value="">{t('create.languageNone')}</option>
            {languages.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.name}
              </option>
            ))}
          </Select>
        </Field>
      ) : null}
      {language ? (
        <div className="flex flex-col gap-xs">
          <Controller
            control={control}
            name="languageMode"
            render={({ field }) => (
              <SegmentedControl
                label={t('create.languageMode', { language: language.name })}
                options={orderedModes(language.modes).map((value) => ({
                  value,
                  label: common(`modes.${value}`),
                }))}
                value={field.value ?? null}
                onChange={(value) => {
                  field.onChange(value);
                  clearErrors('languageMode');
                }}
                invalid={Boolean(errors.languageMode)}
                describedBy={errors.languageMode ? 'manual-language-mode-error' : undefined}
                className="sm:w-72"
              />
            )}
          />
          <FieldError id="manual-language-mode-error" message={errors.languageMode?.message} />
        </div>
      ) : null}

      <p className="text-caption text-on-surface-variant">{t('create.idNote')}</p>
      <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t('create.cancel')}
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? t('create.creating') : t('create.submit')}
        </Button>
      </div>
    </form>
  );
}
