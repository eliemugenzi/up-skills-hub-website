'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  APPLICANT_COUNTRIES,
  EDUCATION_LEVELS,
  type EnrolmentInfo,
  GENDERS,
  HONEYPOT_FIELD,
  REFERRAL_SOURCES,
  courseApplicationSchema,
  formatRwf,
} from '@up-skills-hub/shared';
import { Copy, MapPin } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { type BaseSyntheticEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { type FieldErrors, useForm, useWatch } from 'react-hook-form';
import { type z } from 'zod';
import { Alert } from '@/components/ui/alert';
import { Button, ButtonLink } from '@/components/ui/button';
import { Checkbox, RadioCard } from '@/components/ui/checkbox';
import { ChoiceChip } from '@/components/ui/choice-chip';
import { Field, describedBy } from '@/components/ui/field';
import { FileUpload } from '@/components/ui/file-upload';
import { Honeypot } from '@/components/ui/honeypot';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Stepper } from '@/components/ui/stepper';
import { cn } from '@/lib/cn';
import { type ApplicationActionResult } from './action-result';
import { ApplicationSuccess } from './application-success';
import { ConsentField } from './consent-field';
import { readHoneypot } from './honeypot-value';
import { checkPaymentProof } from './payment-proof';
import { type UploadProblem } from './pdf-upload';
import { type PickerProgram, ProgramPicker } from './program-picker';

type FormInput = z.input<typeof courseApplicationSchema>;
type FormOutput = z.output<typeof courseApplicationSchema>;
type FieldName = keyof FormInput;

const STEPS = ['learn', 'about', 'education', 'payment'] as const;

/** Fields checked before leaving each step (the last step submits the whole form). */
const STEP_FIELDS: FieldName[][] = [
  ['programSlugs', 'languageSlug', 'academicInternship', 'mode'],
  ['fullName', 'email', 'phone', 'gender', 'country', 'homeAddress'],
  ['institution', 'fieldOfStudy', 'educationLevel', 'hasLaptop'],
  ['referralSource', 'message', 'feeTerms', 'consent'],
];

/** Mode cards in the order of the export: onsite first. */
const MODES = ['onsite', 'online'] as const;

/**
 * P4 registration (FR-CRD-05, revised): one form in four steps — what to
 * learn, about you, education, payment and confirm. Going back keeps what
 * was typed. The program from the URL starts selected. The payment
 * screenshot is optional (PNG, JPG or PDF, max 5 MB), checked here and again
 * by the server action. On success the confirmation replaces the form.
 */
export function CourseApplicationForm({
  programs,
  languages,
  initialPrograms = [],
  initialLanguage = '',
  enrolment,
  action,
}: {
  /** Programs to choose from (every published program except language courses). */
  programs: PickerProgram[];
  /** Language and exam preparation courses for the optional dropdown. */
  languages: { slug: string; name: string }[];
  initialPrograms?: string[];
  initialLanguage?: string;
  enrolment: EnrolmentInfo;
  action: (formData: FormData) => Promise<ApplicationActionResult>;
}) {
  const t = useTranslations('CourseApplication');
  const common = useTranslations('Common');
  const stepHeadingRef = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState(0);
  const [moved, setMoved] = useState(false);
  const [proof, setProof] = useState<File | null>(null);
  const [proofError, setProofError] = useState<UploadProblem | undefined>();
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
    resolver: zodResolver(courseApplicationSchema),
    defaultValues: {
      programSlugs: initialPrograms,
      languageSlug: initialLanguage,
      academicInternship: false,
      fullName: '',
      email: '',
      phone: '',
      country: 'RW',
      homeAddress: '',
      institution: '',
      fieldOfStudy: '',
      hasLaptop: false,
      message: '',
    },
  });

  const selectedPrograms = useWatch({ control, name: 'programSlugs' });
  const academicInternship = useWatch({ control, name: 'academicInternship' });

  // Move focus to the new step's heading, but not on first render.
  useEffect(() => {
    if (moved) stepHeadingRef.current?.focus();
  }, [step, moved]);

  function goTo(next: number) {
    setMoved(true);
    setStep(next);
  }

  /** "Something to learn" is a rule across fields, so it is checked here, not per field. */
  function checkSomethingToLearn(values: Pick<FormInput, 'programSlugs' | 'languageSlug'>) {
    const ok = values.programSlugs.length > 0 || Boolean(values.languageSlug) || academicInternship;
    if (ok) clearErrors('programSlugs');
    else setError('programSlugs', { message: t('programs.required') });
    return ok;
  }

  async function next() {
    const valid = await trigger(STEP_FIELDS[step], { shouldFocus: true });
    const learnOk =
      step !== 0 ||
      checkSomethingToLearn({
        programSlugs: selectedPrograms,
        languageSlug: getValues('languageSlug'),
      });
    if (!learnOk) document.getElementById('program-search')?.focus();
    if (valid && learnOk) goTo(step + 1);
  }

  function chooseProof(file: File | null) {
    const problem = checkPaymentProof(file);
    // A refused file is not kept, so it can never be sent.
    setProof(problem ? null : file);
    setProofError(problem ?? undefined);
  }

  async function onSubmit(values: FormOutput, event?: BaseSyntheticEvent) {
    setStatus('idle');
    const formData = new FormData();
    for (const [key, value] of Object.entries(values)) {
      if (Array.isArray(value)) value.forEach((item) => formData.append(key, item));
      else if (value !== undefined && value !== null) formData.set(key, String(value));
    }
    if (proof) formData.set('paymentProof', proof);
    formData.set(HONEYPOT_FIELD, readHoneypot(event));
    try {
      const result = await action(formData);
      if (result.ok) {
        setSentTo(values.email);
      } else {
        setStatus(result.reason);
        if (result.files?.paymentProof) setProofError(result.files.paymentProof);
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
        text={t('success.text', { fee: formatRwf(enrolment.registrationFee) })}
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
            onChange={(slugs) => {
              setValue('programSlugs', slugs);
              if (slugs.length) clearErrors('programSlugs');
            }}
            error={error('programSlugs')}
          />

          {languages.length ? (
            <Field
              id="languageSlug"
              label={t('fields.language')}
              optionalLabel={common('optional')}
            >
              <Select id="languageSlug" {...register('languageSlug')}>
                <option value="">{t('fields.languageNone')}</option>
                {languages.map((language) => (
                  <option key={language.slug} value={language.slug}>
                    {language.name}
                  </option>
                ))}
              </Select>
            </Field>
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
                    if (event.target.checked) clearErrors('programSlugs');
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
          </div>

          <fieldset
            className="flex flex-col gap-xs"
            aria-describedby={errors.mode ? 'mode-error' : undefined}
          >
            <Legend required>{t('fields.mode')}</Legend>
            <div className="grid grid-cols-1 gap-md sm:grid-cols-2">
              {MODES.map((mode) => (
                <RadioCard
                  key={mode}
                  id={`mode-${mode}`}
                  value={mode}
                  label={t(`modes.${mode}.label`, { campus: enrolment.campus })}
                  description={t(`modes.${mode}.text`)}
                  className="rounded-lg"
                  aria-invalid={errors.mode ? true : undefined}
                  {...register('mode')}
                />
              ))}
            </div>
            <FieldError id="mode-error" message={errors.mode ? t('fields.modeError') : undefined} />
          </fieldset>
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
                autoComplete="tel-national"
                prefix="+250"
                placeholder={t('fields.phonePlaceholder')}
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
              <Select
                id="country"
                autoComplete="country"
                {...aria('country', error('country'))}
                {...register('country')}
              >
                {APPLICANT_COUNTRIES.map((country) => (
                  <option key={country} value={country}>
                    {t(`countries.${country}`)}
                  </option>
                ))}
              </Select>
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
            {academicInternship ? (
              <p className="flex items-start gap-sm text-body-sm text-on-surface-variant">
                <MapPin
                  className="mt-0.5 size-4 shrink-0 text-primary"
                  strokeWidth={1.75}
                  aria-hidden
                />
                {t('letterNote', { office: enrolment.office })}
              </p>
            ) : null}
          </div>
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

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p id={id} className="text-caption text-error">
      {message}
    </p>
  ) : null;
}

/** Registration fee and the Mobile Money code, with a copy button. */
function PaymentCard({ enrolment, fee }: { enrolment: EnrolmentInfo; fee: string }) {
  const t = useTranslations('CourseApplication.payment');
  const [copied, setCopied] = useState(false);
  const { code, name } = enrolment.mobileMoney;

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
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
        </div>
        <Button
          variant="secondary"
          size="compact"
          onClick={copy}
          aria-label={t('copyLabel', { code })}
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
