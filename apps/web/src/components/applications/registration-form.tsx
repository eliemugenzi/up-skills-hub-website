'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  type CourseMode,
  EDUCATION_LEVELS,
  type EnrolmentInfo,
  GENDERS,
  HONEYPOT_FIELD,
  INTERNSHIP_TRACKS,
  REFERRAL_SOURCES,
  registrationSchema,
  formatRwf,
  mobileMoneyDialString,
} from '@up-skills-hub/shared';
import { getCountryCallingCode, isSupportedCountry } from 'libphonenumber-js';
import { Copy } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { type BaseSyntheticEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { Controller, type FieldErrors, useForm, useWatch } from 'react-hook-form';
import { type z } from 'zod';
import { Alert } from '@/components/ui/alert';
import { Button, ButtonLink } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ChoiceChip } from '@/components/ui/choice-chip';
import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
import { describedBy, Field, FieldError } from '@/components/ui/field';
import { FileUpload } from '@/components/ui/file-upload';
import { Honeypot } from '@/components/ui/honeypot';
import { Input, Textarea } from '@/components/ui/input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Select } from '@/components/ui/select';
import { Stepper } from '@/components/ui/stepper';
import { cn } from '@/lib/cn';
import { type ApplicationActionResult } from './action-result';
import { ApplicationSuccess } from './application-success';
import { ConsentField } from './consent-field';
import { readHoneypot } from './honeypot-value';
import { checkPaymentProof } from './payment-proof';
import { type UploadProblem, checkPdfUpload } from './pdf-upload';
import {
  newChoice,
  orderedModes,
  type PickerChoice,
  type PickerProgram,
  ProgramPicker,
} from './program-picker';

type FormInput = z.input<typeof registrationSchema>;
type FormOutput = z.output<typeof registrationSchema>;
type FieldName = keyof FormInput;

const STEPS = ['learn', 'about', 'education', 'payment'] as const;

/** Fields checked before leaving each step (the last step submits the whole form). */
const STEP_FIELDS: FieldName[][] = [
  ['programs', 'languageSlug', 'languageMode', 'academicInternship', 'internshipTrack'],
  ['fullName', 'email', 'phone', 'gender', 'country', 'homeAddress'],
  ['institution', 'fieldOfStudy', 'educationLevel', 'hasLaptop'],
  ['referralSource', 'message', 'feeTerms', 'consent'],
];

/** The mode of a course offered in only one way (so there is nothing to choose), else none. */
function soleMode(course: { modes: CourseMode[] } | undefined): CourseMode | undefined {
  return course?.modes.length === 1 ? course.modes[0] : undefined;
}

/** "+250" for Rwanda, "+254" for Kenya…; nothing for places without a dialling code. */
function callingCode(country: string): string | null {
  return isSupportedCountry(country) ? `+${getCountryCallingCode(country)}` : null;
}

/**
 * P4 registration (FR-CRD-05, FR-INT-03, revised): one form for trainees and
 * interns, in four steps — what to learn, about you, education, payment and
 * confirm. Each chosen program (and the language course) gets its own
 * onsite / online choice. Going back keeps what was typed. The program (or the internship)
 * from the link starts selected. The country is a searchable list of every
 * country, and the phone number is checked for that country. Files are
 * optional and checked here and again by the server action: the payment
 * screenshot (PNG, JPG or PDF, max 5 MB) and, for interns, the
 * recommendation letter (PDF, max 5 MB). On success the confirmation
 * replaces the form.
 */
export function RegistrationForm({
  programs,
  languages,
  countries,
  defaultCountry,
  initialPrograms = [],
  initialLanguage = '',
  initialInternship = false,
  enrolment,
  action,
}: {
  /** Programs to choose from (every published program except language courses). */
  programs: PickerProgram[];
  /** Language and exam preparation courses for the optional dropdown, with their modes. */
  languages: { slug: string; name: string; modes: CourseMode[] }[];
  /** Every country (Rwanda first), for the searchable country field. */
  countries: ComboboxOption[];
  defaultCountry: string;
  initialPrograms?: string[];
  initialLanguage?: string;
  /** Ticks the Academic Internship, e.g. from "Apply for Internship". */
  initialInternship?: boolean;
  enrolment: EnrolmentInfo;
  action: (formData: FormData) => Promise<ApplicationActionResult>;
}) {
  const t = useTranslations('Registration');
  const common = useTranslations('Common');
  const stepHeadingRef = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState(0);
  const [moved, setMoved] = useState(false);
  const [proof, setProof] = useState<File | null>(null);
  const [proofError, setProofError] = useState<UploadProblem | undefined>();
  const [letter, setLetter] = useState<File | null>(null);
  const [letterError, setLetterError] = useState<UploadProblem | undefined>();
  const [status, setStatus] = useState<'idle' | 'invalid' | 'failed'>('idle');
  const [sentTo, setSentTo] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    trigger,
    control,
    getValues,
    setValue,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(registrationSchema),
    defaultValues: {
      programs: initialPrograms.flatMap((slug) => {
        const program = programs.find((p) => p.slug === slug);
        return program ? [newChoice(program)] : [];
      }) as FormInput['programs'],
      languageSlug: initialLanguage,
      languageMode: soleMode(languages.find((l) => l.slug === initialLanguage)),
      academicInternship: initialInternship,
      fullName: '',
      email: '',
      phone: '',
      country: defaultCountry,
      homeAddress: '',
      institution: '',
      fieldOfStudy: '',
      hasLaptop: false,
      message: '',
    },
  });

  const selectedPrograms = useWatch({ control, name: 'programs' }) as PickerChoice[];
  const languageSlug = useWatch({ control, name: 'languageSlug' });
  const language = languages.find((l) => l.slug === languageSlug);
  const academicInternship = useWatch({ control, name: 'academicInternship' });
  const country = useWatch({ control, name: 'country' });
  const phonePrefix = callingCode(country);

  // Move focus to the new step's heading, but not on first render.
  useEffect(() => {
    if (moved) stepHeadingRef.current?.focus();
  }, [step, moved]);

  function goTo(next: number) {
    setMoved(true);
    setStep(next);
  }

  /** "Something to learn" is a rule across fields, so it is checked here, not per field. */
  function checkSomethingToLearn(values: { programs: unknown[]; languageSlug?: string }) {
    const ok = values.programs.length > 0 || Boolean(values.languageSlug) || academicInternship;
    // Kept on `root.programs` so the per-program mode errors stay untouched.
    if (ok) clearErrors('root.programs');
    else setError('root.programs', { message: t('programs.required') });
    return ok;
  }

  async function next() {
    const valid = await trigger(STEP_FIELDS[step], { shouldFocus: true });
    const learnOk =
      step !== 0 ||
      checkSomethingToLearn({
        programs: selectedPrograms,
        languageSlug: getValues('languageSlug'),
      });
    if (!learnOk) document.getElementById('program-search')?.focus();
    else if (!valid && step === 0) {
      // Mode choices are custom radio groups: focus the first one still unanswered.
      document
        .querySelector<HTMLElement>('[role="radiogroup"][aria-invalid="true"] [tabindex="0"]')
        ?.focus();
    }
    if (valid && learnOk) goTo(step + 1);
  }

  function chooseProof(file: File | null) {
    const problem = checkPaymentProof(file);
    // A refused file is not kept, so it can never be sent.
    setProof(problem ? null : file);
    setProofError(problem ?? undefined);
  }

  function chooseLetter(file: File | null) {
    const problem = checkPdfUpload(file, { required: false });
    setLetter(problem ? null : file);
    setLetterError(problem ?? undefined);
  }

  async function onSubmit(values: FormOutput, event?: BaseSyntheticEvent) {
    setStatus('idle');
    const formData = new FormData();
    for (const [key, value] of Object.entries(values)) {
      if (key === 'programs') formData.set(key, JSON.stringify(value));
      else if (value !== undefined && value !== null) formData.set(key, String(value));
    }
    if (proof) formData.set('paymentProof', proof);
    if (letter && values.academicInternship) formData.set('recommendationLetter', letter);
    formData.set(HONEYPOT_FIELD, readHoneypot(event));
    try {
      const result = await action(formData);
      if (result.ok) {
        setSentTo(values.email);
      } else {
        setStatus(result.reason);
        if (result.files?.paymentProof) setProofError(result.files.paymentProof);
        if (result.files?.recommendationLetter) setLetterError(result.files.recommendationLetter);
      }
    } catch {
      setStatus('failed');
    }
  }

  function onInvalid(invalid: FieldErrors<FormInput>) {
    // An error on an earlier step (unlikely: each step is checked) sends the applicant back there.
    const stepWithError = STEP_FIELDS.findIndex((fields) => fields.some((f) => invalid[f]));
    if (stepWithError !== -1 && stepWithError < step) goTo(stepWithError);
  }

  if (sentTo) {
    return (
      <ApplicationSuccess
        title={t('success.title')}
        text={t('success.text')}
        nextTitle={t('success.nextTitle')}
        steps={(['call', 'payment', 'start'] as const).map((key) => ({
          title: t(`success.steps.${key}.title`),
          text: t(`success.steps.${key}.text`, {
            fee: formatRwf(enrolment.registrationFee),
            area: enrolment.area,
          }),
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

  const error = (name: FieldName) => errors[name]?.message;
  const aria = (id: string, message: unknown) => ({
    'aria-invalid': message ? true : undefined,
    'aria-describedby': describedBy(id, { error: message }),
    'aria-required': true,
  });
  const fee = formatRwf(enrolment.registrationFee);
  const stepName = t(`steps.${STEPS[step]}`);

  return (
    <>
      <header className="flex flex-col gap-lg border-b border-outline pb-xl">
        <h1
          ref={step === 0 ? stepHeadingRef : undefined}
          tabIndex={-1}
          className={cn(
            'text-h2-mobile text-balance text-on-surface outline-none lg:text-h2',
            step > 0 && 'sr-only',
          )}
        >
          {t('title')}
        </h1>
        {step > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-md">
            <h2 ref={stepHeadingRef} tabIndex={-1} className="text-h3 text-on-surface outline-none">
              {stepName}
            </h2>
            <span className="rounded-full border border-outline bg-surface-alt px-md py-xs text-caption text-on-surface-variant">
              {t('stepOf', { current: step + 1, total: STEPS.length })}
            </span>
          </div>
        ) : null}
        <Stepper
          steps={STEPS.map((key) => t(`steps.${key}`))}
          current={step}
          label={t('progressLabel')}
          doneLabel={t('stepDone')}
          className="grid-cols-2 sm:grid-cols-4"
        />
      </header>

      <form
        onSubmit={handleSubmit(onSubmit, onInvalid)}
        noValidate
        aria-label={stepName}
        className="relative flex flex-col gap-xl"
      >
        <p className="text-caption text-on-surface-variant">{common('requiredNote')}</p>
        <Honeypot />

        {/* Step 1: what to learn */}
        <StepPanel active={step === 0}>
          <ProgramPicker
            programs={programs}
            selected={selectedPrograms}
            onChange={(choices) => {
              // Re-validate only once errors are showing, so a new pick is not flagged at once.
              setValue('programs', choices as FormInput['programs'], {
                shouldValidate: Boolean(errors.programs),
              });
              if (choices.length) clearErrors('root.programs');
            }}
            error={errors.root?.programs?.message ?? errors.programs?.message}
            modeErrors={selectedPrograms.map((_, index) =>
              errors.programs?.[index]?.mode ? t('fields.modeError') : undefined,
            )}
            campus={enrolment.campus}
          />

          {languages.length ? (
            <Field
              id="languageSlug"
              label={t('fields.language')}
              optionalLabel={common('optional')}
            >
              <Select
                id="languageSlug"
                {...register('languageSlug', {
                  onChange: (event: { target: { value: string } }) => {
                    const next = languages.find((l) => l.slug === event.target.value);
                    const current = getValues('languageMode');
                    if (!next || !current || !next.modes.includes(current)) {
                      setValue('languageMode', soleMode(next));
                    }
                    clearErrors('languageMode');
                  },
                })}
              >
                <option value="">{t('fields.languageNone')}</option>
                {languages.map((language) => (
                  <option key={language.slug} value={language.slug}>
                    {language.name}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}

          {language ? (
            <div className="flex flex-col gap-xs">
              <p className="text-label text-on-surface" id="language-mode-label">
                {t('fields.mode')}
                <span className="text-error" aria-hidden>
                  {' '}
                  *
                </span>
              </p>
              <Controller
                control={control}
                name="languageMode"
                render={({ field }) => (
                  <SegmentedControl
                    label={t('programs.modeLabel', { program: language.name })}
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
                    describedBy={errors.languageMode ? 'languageMode-error' : undefined}
                    className="sm:w-72"
                  />
                )}
              />
              <FieldError
                id="languageMode-error"
                message={errors.languageMode ? t('fields.modeError') : undefined}
              />
            </div>
          ) : null}

          <div
            className="flex flex-col gap-xs"
            role="group"
            aria-labelledby="internship-track-label"
          >
            <p className="text-label text-on-surface" id="internship-track-label">
              {t('fields.internshipTrack')}
            </p>
            <label
              htmlFor="academicInternship"
              className="flex cursor-pointer items-start gap-md rounded-lg border border-outline bg-surface-alt p-lg transition-colors duration-120 ease-out hover:border-outline-strong has-checked:border-primary has-checked:bg-primary-container has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
            >
              <input
                id="academicInternship"
                type="checkbox"
                aria-labelledby="internship-title"
                aria-describedby="internship-text"
                className="mt-0.5 size-5 shrink-0 accent-primary"
                {...register('academicInternship', {
                  onChange: (event: { target: { checked: boolean } }) => {
                    if (event.target.checked) clearErrors('root.programs');
                  },
                })}
              />
              <span className="flex flex-col gap-xs">
                <span id="internship-title" className="text-label text-on-surface">
                  {t('fields.internship')}
                </span>
                <span id="internship-text" className="text-caption text-on-surface-variant">
                  {t('fields.internshipText')}
                </span>
              </span>
            </label>
            {academicInternship ? (
              <Field
                id="internshipTrack"
                label={t('fields.internshipArea')}
                helper={t('fields.internshipAreaHint')}
                required
                error={errors.internshipTrack ? t('fields.internshipAreaError') : undefined}
                className="mt-sm sm:w-96"
              >
                <Select
                  id="internshipTrack"
                  defaultValue=""
                  aria-invalid={errors.internshipTrack ? true : undefined}
                  aria-describedby={describedBy('internshipTrack', {
                    helper: true,
                    error: errors.internshipTrack,
                  })}
                  aria-required
                  {...register('internshipTrack', {
                    setValueAs: (value: string) => value || null,
                  })}
                >
                  <option value="" disabled>
                    {t('fields.internshipAreaPlaceholder')}
                  </option>
                  {INTERNSHIP_TRACKS.map((track) => (
                    <option key={track} value={track}>
                      {common(`internshipTracks.${track}`)}
                    </option>
                  ))}
                </Select>
              </Field>
            ) : null}
          </div>
        </StepPanel>

        {/* Step 2: about you */}
        <StepPanel active={step === 1}>
          <div className="grid grid-cols-1 gap-xl sm:grid-cols-2">
            <Field id="fullName" label={t('fields.fullName')} required error={error('fullName')}>
              <Input
                id="fullName"
                autoComplete="name"
                placeholder={t('fields.fullNamePlaceholder')}
                {...aria('fullName', error('fullName'))}
                {...register('fullName')}
              />
            </Field>
            <Field id="email" label={t('fields.email')} required error={error('email')}>
              <Input
                id="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder={t('fields.emailPlaceholder')}
                {...aria('email', error('email'))}
                {...register('email')}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-xl sm:grid-cols-2">
            <Field id="phone" label={t('fields.phone')} required error={error('phone')}>
              <Input
                id="phone"
                type="tel"
                inputMode="tel"
                autoComplete={phonePrefix ? 'tel-national' : 'tel'}
                prefix={phonePrefix ?? undefined}
                placeholder={
                  country === 'RW'
                    ? t('fields.phonePlaceholder')
                    : t('fields.phonePlaceholderOther')
                }
                {...aria('phone', error('phone'))}
                {...register('phone')}
              />
            </Field>
            <fieldset
              className="flex flex-col gap-xs"
              aria-describedby={errors.gender ? 'gender-error' : undefined}
            >
              <Legend required>{t('fields.gender')}</Legend>
              <div className="grid grid-cols-2 gap-md">
                {GENDERS.map((gender) => (
                  <label
                    key={gender}
                    htmlFor={`gender-${gender}`}
                    className="flex h-12 cursor-pointer items-center gap-sm rounded-md border border-outline bg-surface px-md text-label text-on-surface transition-colors duration-120 ease-out hover:border-outline-strong has-checked:border-primary has-checked:bg-primary-container has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
                  >
                    <input
                      id={`gender-${gender}`}
                      type="radio"
                      value={gender}
                      className="size-5 shrink-0 accent-primary"
                      {...register('gender')}
                    />
                    {t(`genders.${gender}`)}
                  </label>
                ))}
              </div>
              <FieldError id="gender-error" message={error('gender')} />
            </fieldset>
          </div>
          <div className="grid grid-cols-1 gap-xl sm:grid-cols-2">
            <Field id="country" label={t('fields.country')} required error={error('country')}>
              <Controller
                control={control}
                name="country"
                render={({ field }) => (
                  <Combobox
                    id="country"
                    options={countries}
                    value={field.value}
                    onChange={(next) => {
                      field.onChange(next);
                      // The phone rule depends on the country: re-check a number already typed.
                      if (getValues('phone')) void trigger('phone');
                    }}
                    onBlur={field.onBlur}
                    placeholder={t('fields.countrySearch')}
                    noResultsText={t('fields.countryNoResults')}
                    {...aria('country', error('country'))}
                  />
                )}
              />
            </Field>
            <Field
              id="homeAddress"
              label={t('fields.homeAddress')}
              required
              error={error('homeAddress')}
            >
              <Input
                id="homeAddress"
                autoComplete="street-address"
                placeholder={t('fields.homeAddressPlaceholder')}
                {...aria('homeAddress', error('homeAddress'))}
                {...register('homeAddress')}
              />
            </Field>
          </div>
        </StepPanel>

        {/* Step 3: education */}
        <StepPanel active={step === 2}>
          <Field
            id="institution"
            label={t('fields.institution')}
            required
            error={error('institution')}
          >
            <Input
              id="institution"
              autoComplete="organization"
              placeholder={t('fields.institutionPlaceholder')}
              {...aria('institution', error('institution'))}
              {...register('institution')}
            />
          </Field>
          <Field
            id="fieldOfStudy"
            label={t('fields.fieldOfStudy')}
            required
            error={error('fieldOfStudy')}
          >
            <Input
              id="fieldOfStudy"
              placeholder={t('fields.fieldOfStudyPlaceholder')}
              {...aria('fieldOfStudy', error('fieldOfStudy'))}
              {...register('fieldOfStudy')}
            />
          </Field>
          <fieldset
            className="flex flex-col gap-xs"
            aria-describedby={errors.educationLevel ? 'educationLevel-error' : undefined}
          >
            <Legend required>{t('fields.educationLevel')}</Legend>
            <div className="flex flex-wrap items-center gap-sm">
              {EDUCATION_LEVELS.map((level) => (
                <ChoiceChip
                  key={level}
                  id={`level-${level}`}
                  value={level}
                  label={t(`education.${level}`)}
                  aria-invalid={errors.educationLevel ? true : undefined}
                  {...register('educationLevel')}
                />
              ))}
            </div>
            <FieldError id="educationLevel-error" message={error('educationLevel')} />
          </fieldset>
          <div className="flex flex-col gap-md rounded-lg border border-outline bg-surface-alt p-lg">
            <Checkbox id="hasLaptop" label={t('fields.hasLaptop')} {...register('hasLaptop')} />
          </div>
          {academicInternship ? (
            <FileUpload
              id="recommendationLetter"
              label={t('fields.recommendationLetter')}
              optionalLabel={common('optional')}
              helper={t('fields.recommendationLetterHelper', { office: enrolment.office })}
              accept="application/pdf"
              file={letter}
              onFileChange={chooseLetter}
              error={letterError ? t(`letterErrors.${letterError}`) : undefined}
              texts={{
                drop: t('letterUpload.drop'),
                browse: t('upload.browse'),
                choose: t('upload.choose'),
                remove: (name) => t('upload.remove', { name }),
              }}
            />
          ) : null}
        </StepPanel>

        {/* Step 4: payment and confirm */}
        <StepPanel active={step === 3}>
          <PaymentCard enrolment={enrolment} fee={fee} />

          <FileUpload
            id="paymentProof"
            label={t('fields.paymentProof')}
            optionalLabel={common('optional')}
            helper={t('fields.paymentProofHelper')}
            accept="image/png,image/jpeg,application/pdf"
            file={proof}
            onFileChange={chooseProof}
            error={proofError ? t(`uploadErrors.${proofError}`) : undefined}
            texts={{
              drop: t('upload.drop'),
              browse: t('upload.browse'),
              choose: t('upload.choose'),
              remove: (name) => t('upload.remove', { name }),
            }}
          />

          <fieldset className="flex flex-col gap-xs">
            <Legend>{t('fields.referral')}</Legend>
            <div className="flex flex-wrap items-center gap-sm">
              {REFERRAL_SOURCES.map((source) => (
                <ChoiceChip
                  key={source}
                  id={`referral-${source}`}
                  value={source}
                  label={t(`referrals.${source}`)}
                  {...register('referralSource')}
                />
              ))}
            </div>
          </fieldset>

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
              aria-invalid={error('message') ? true : undefined}
              aria-describedby={describedBy('message', { error: error('message') })}
              {...register('message')}
            />
          </Field>

          <ConsentField
            id="feeTerms"
            label={t('feeTerms')}
            error={error('feeTerms')}
            {...register('feeTerms')}
          />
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
        </StepPanel>

        <div
          className={cn(
            'flex items-center gap-md border-t border-outline pt-lg',
            step === 0 ? 'justify-end' : 'justify-between',
          )}
        >
          {step > 0 ? (
            <Button variant="ghost" onClick={() => goTo(step - 1)} disabled={isSubmitting}>
              {t('back')}
            </Button>
          ) : null}
          {step < STEPS.length - 1 ? (
            <Button key="continue" onClick={next}>
              {t('continue')}
            </Button>
          ) : (
            <Button key="submit" type="submit" disabled={isSubmitting}>
              {isSubmitting ? common('sending') : t('submit')}
            </Button>
          )}
        </div>
      </form>
    </>
  );
}

/** Keeps every step mounted (so values and registrations stay) but shows only the active one. */
function StepPanel({ active, children }: { active: boolean; children: ReactNode }) {
  return <div className={cn('flex flex-col gap-xl', !active && 'hidden')}>{children}</div>;
}

function Legend({ required = false, children }: { required?: boolean; children: ReactNode }) {
  return (
    <legend className="mb-xs text-label text-on-surface">
      {children}
      {required ? (
        <span className="text-error" aria-hidden>
          {' '}
          *
        </span>
      ) : null}
    </legend>
  );
}

/** Registration fee and the Mobile Money code, with a copy button. */
function PaymentCard({ enrolment, fee }: { enrolment: EnrolmentInfo; fee: string }) {
  const t = useTranslations('Registration.payment');
  const [copied, setCopied] = useState(false);
  const { code, name } = enrolment.mobileMoney;
  const dial = mobileMoneyDialString(code);

  /** Copies the whole USSD string (*182*8*1*<code>#), ready to paste into the dialler. */
  async function copy() {
    try {
      await navigator.clipboard.writeText(dial);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex flex-col gap-md rounded-lg border border-outline bg-primary-container p-lg sm:p-xl">
      <p className="text-label text-on-primary-container">{t('fee', { fee })}</p>
      <div className="flex flex-wrap items-center justify-between gap-md rounded-md border border-outline bg-surface px-lg py-md">
        <div className="flex min-w-0 flex-col">
          <span className="text-caption text-on-surface-variant">{t('via')}</span>
          <span className="text-h4 text-on-surface tabular-nums">{t('code', { code, name })}</span>
          <span className="text-body-sm text-on-surface-variant tabular-nums">
            {t('dial', { dial })}
          </span>
        </div>
        <Button
          variant="secondary"
          size="compact"
          onClick={copy}
          aria-label={t('copyLabel', { dial })}
          className="shrink-0"
        >
          <Copy className="size-4" strokeWidth={1.75} aria-hidden />
          {copied ? t('copied') : t('copy')}
        </Button>
      </div>
      <p aria-live="polite" className="sr-only">
        {copied ? t('copied') : ''}
      </p>
    </div>
  );
}
