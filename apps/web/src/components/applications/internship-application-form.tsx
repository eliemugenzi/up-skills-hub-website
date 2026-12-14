'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  HONEYPOT_FIELD,
  INTERNSHIP_TYPES,
  internshipApplicationSchema,
} from '@up-skills-hub/shared';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { type BaseSyntheticEvent, useEffect, useRef, useState } from 'react';
import { type FieldErrors, useForm } from 'react-hook-form';
import { type z } from 'zod';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, ButtonLink } from '@/components/ui/button';
import { RadioCard } from '@/components/ui/checkbox';
import { Field, describedBy } from '@/components/ui/field';
import { FileUpload } from '@/components/ui/file-upload';
import { Honeypot } from '@/components/ui/honeypot';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Stepper } from '@/components/ui/stepper';
import { type ApplicationActionResult } from './action-result';
import { ApplicationSuccess } from './application-success';
import { ConsentField } from './consent-field';
import { readHoneypot } from './honeypot-value';
import { type UploadProblem, checkPdfUpload } from './pdf-upload';

type FormInput = z.input<typeof internshipApplicationSchema>;
type FormOutput = z.output<typeof internshipApplicationSchema>;
type FieldName = keyof FormInput;

const STEPS = ['personal', 'studies', 'documents'] as const;

/** Fields checked before leaving each step (the last step submits the whole form). */
const STEP_FIELDS: FieldName[][] = [
  ['fullName', 'phone', 'email'],
  [
    'institution',
    'fieldOfStudy',
    'internshipType',
    'preferredTrack',
    'availableFrom',
    'availableTo',
  ],
  ['consent'],
];

/**
 * P6 internship application (FR-INT-03) in three steps: personal details,
 * studies and track, documents. One form holds every step, so going back
 * keeps what was typed. The CV (required) and institution letter (optional)
 * are PDFs of at most 5 MB, checked here and again by the server action.
 */
export function InternshipApplicationForm({
  tracks,
  action,
}: {
  /** Preferred-track options: the published courses (slug and name). */
  tracks: { slug: string; name: string }[];
  action: (formData: FormData) => Promise<ApplicationActionResult>;
}) {
  const t = useTranslations('InternshipApplication');
  const common = useTranslations('Common');
  const stepHeadingRef = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState(0);
  const [moved, setMoved] = useState(false);
  const [cv, setCv] = useState<File | null>(null);
  const [letter, setLetter] = useState<File | null>(null);
  const [fileErrors, setFileErrors] = useState<{ cv?: UploadProblem; letter?: UploadProblem }>({});
  const [status, setStatus] = useState<'idle' | 'invalid' | 'failed'>('idle');
  const [sentTo, setSentTo] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    trigger,
    getValues,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(internshipApplicationSchema),
    defaultValues: {
      fullName: '',
      phone: '',
      email: '',
      institution: '',
      fieldOfStudy: '',
      preferredTrack: '',
      availableFrom: '',
      availableTo: '',
    },
  });

  // Move focus to the new step's heading, but not on first render.
  useEffect(() => {
    if (moved) stepHeadingRef.current?.focus();
  }, [step, moved]);

  function goTo(next: number) {
    setMoved(true);
    setStep(next);
  }

  /** The date-order rule is a refinement of the whole schema, so check it with the schema here. */
  function checkDateOrder() {
    const result = internshipApplicationSchema.safeParse({ ...getValues(), consent: true });
    const issue = result.success
      ? undefined
      : result.error.issues.find((i) => i.path[0] === 'availableTo' && i.code === 'custom');
    if (issue) setError('availableTo', { message: issue.message }, { shouldFocus: true });
    return !issue;
  }

  async function next() {
    const valid = await trigger(STEP_FIELDS[step], { shouldFocus: true });
    if (!valid) return;
    if (step === 1 && !checkDateOrder()) return;
    goTo(step + 1);
  }

  function chooseFile(kind: 'cv' | 'letter', file: File | null) {
    const problem = file ? checkPdfUpload(file, { required: false }) : null;
    // A refused file is not kept, so it can never be sent.
    (kind === 'cv' ? setCv : setLetter)(problem ? null : file);
    setFileErrors((current) => ({ ...current, [kind]: problem ?? undefined }));
  }

  function checkFiles() {
    const problems = {
      cv: checkPdfUpload(cv, { required: true }) ?? undefined,
      letter: checkPdfUpload(letter, { required: false }) ?? undefined,
    };
    setFileErrors(problems);
    if (problems.cv) document.getElementById('cv')?.focus();
    return !problems.cv && !problems.letter;
  }

  async function onSubmit(values: FormOutput, event?: BaseSyntheticEvent) {
    if (!checkFiles() || !cv) return;
    setStatus('idle');
    const formData = new FormData();
    for (const [key, value] of Object.entries(values)) formData.set(key, String(value));
    formData.set('cv', cv);
    if (letter) formData.set('letter', letter);
    formData.set(HONEYPOT_FIELD, readHoneypot(event));
    try {
      const result = await action(formData);
      if (result.ok) {
        setSentTo(values.email);
      } else {
        setStatus(result.reason);
        if (result.files) setFileErrors(result.files);
      }
    } catch {
      setStatus('failed');
    }
  }

  function onInvalid(invalid: FieldErrors<FormInput>) {
    checkFiles();
    // An error on an earlier step (unlikely: each step is checked) sends the applicant back there.
    const stepWithError = STEP_FIELDS.findIndex((fields) => fields.some((f) => invalid[f]));
    if (stepWithError !== -1 && stepWithError < step) goTo(stepWithError);
  }

  if (sentTo) {
    return (
      <ApplicationSuccess
        title={t('success.title')}
        text={t('success.text', { email: sentTo })}
        nextTitle={t('success.nextTitle')}
        steps={(['review', 'interview', 'start'] as const).map((key) => ({
          title: t(`success.steps.${key}.title`),
          text: t(`success.steps.${key}.text`),
        }))}
        actions={
          <>
            <ButtonLink href="/internship" variant="secondary">
              {t('success.programme')}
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
  });
  const uploadError = (problem?: UploadProblem) =>
    problem ? t(`upload.errors.${problem}`) : undefined;
  const uploadTexts = {
    drop: t('upload.drop'),
    browse: t('upload.browse'),
    choose: t('upload.choose'),
    remove: (name: string) => t('upload.remove', { name }),
  };

  return (
    <>
      <header className="flex flex-col gap-xl border-b border-outline pb-xl">
        <div className="flex flex-col gap-xs">
          <p className="text-overline text-primary uppercase">{t('overline')}</p>
          <h1 className="text-h2-mobile text-balance text-on-surface lg:text-h2">{t('title')}</h1>
        </div>
        <Stepper
          steps={STEPS.map((key) => t(`steps.${key}`))}
          current={step}
          label={t('progress')}
          doneLabel={t('done')}
        />
      </header>

      <form
        onSubmit={(event) => {
          // Enter on an earlier step moves on instead of submitting.
          if (step < STEPS.length - 1) {
            event.preventDefault();
            void next();
            return;
          }
          void handleSubmit(onSubmit, onInvalid)(event);
        }}
        noValidate
        className="relative flex flex-col gap-xl"
      >
        <Honeypot />

        <div className="flex flex-wrap items-center justify-between gap-md">
          <h2 ref={stepHeadingRef} tabIndex={-1} className="text-h3 text-on-surface outline-none">
            {t(`stepTitles.${STEPS[step]}`)}
          </h2>
          <Badge tone="skill">{t('stepOf', { current: step + 1, total: STEPS.length })}</Badge>
        </div>
        <p className="-mt-md text-caption text-on-surface-variant">{common('requiredNote')}</p>

        {/* Step 1: personal details */}
        <div hidden={step !== 0} className="flex flex-col gap-xl">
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
          <div className="grid grid-cols-1 gap-xl sm:grid-cols-2">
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
          </div>
        </div>

        {/* Step 2: studies and track */}
        <div hidden={step !== 1} className="flex flex-col gap-xl">
          <div className="grid grid-cols-1 gap-xl sm:grid-cols-2">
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
                aria-required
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
                aria-required
                {...aria('fieldOfStudy', error('fieldOfStudy'))}
                {...register('fieldOfStudy')}
              />
            </Field>
          </div>

          <fieldset
            className="flex flex-col gap-sm"
            aria-describedby={errors.internshipType ? 'internshipType-error' : undefined}
          >
            <legend className="mb-xs text-label text-on-surface">
              {t('fields.internshipType')}
              <span className="text-error" aria-hidden>
                {' '}
                *
              </span>
            </legend>
            <div className="grid grid-cols-1 gap-md sm:grid-cols-2">
              {INTERNSHIP_TYPES.map((type) => (
                <RadioCard
                  key={type}
                  id={`internshipType-${type}`}
                  value={type}
                  label={t(`types.${type}.label`)}
                  description={t(`types.${type}.description`)}
                  aria-invalid={errors.internshipType ? true : undefined}
                  {...register('internshipType')}
                />
              ))}
            </div>
            {errors.internshipType ? (
              <p id="internshipType-error" className="text-caption text-error">
                {errors.internshipType.message}
              </p>
            ) : null}
          </fieldset>

          <Field
            id="preferredTrack"
            label={t('fields.preferredTrack')}
            required
            error={error('preferredTrack')}
            helper={tracks.length === 0 ? t('fields.noTracks') : undefined}
          >
            <Select
              id="preferredTrack"
              aria-required
              disabled={tracks.length === 0}
              aria-invalid={error('preferredTrack') ? true : undefined}
              aria-describedby={describedBy('preferredTrack', {
                helper: tracks.length === 0,
                error: error('preferredTrack'),
              })}
              {...register('preferredTrack')}
            >
              <option value="" disabled>
                {t('fields.trackPlaceholder')}
              </option>
              {tracks.map((track) => (
                <option key={track.slug} value={track.slug}>
                  {track.name}
                </option>
              ))}
            </Select>
          </Field>

          <div className="grid grid-cols-1 gap-xl sm:grid-cols-2">
            <Field
              id="availableFrom"
              label={t('fields.availableFrom')}
              required
              error={error('availableFrom')}
            >
              <Input
                id="availableFrom"
                type="date"
                aria-required
                {...aria('availableFrom', error('availableFrom'))}
                {...register('availableFrom')}
              />
            </Field>
            <Field
              id="availableTo"
              label={t('fields.availableTo')}
              required
              error={error('availableTo')}
            >
              <Input
                id="availableTo"
                type="date"
                aria-required
                {...aria('availableTo', error('availableTo'))}
                {...register('availableTo')}
              />
            </Field>
          </div>
        </div>

        {/* Step 3: documents */}
        <div hidden={step !== 2} className="flex flex-col gap-xl">
          <FileUpload
            id="cv"
            label={t('fields.cv')}
            required
            helper={t('upload.hint')}
            accept="application/pdf,.pdf"
            file={cv}
            onFileChange={(file) => chooseFile('cv', file)}
            error={uploadError(fileErrors.cv)}
            texts={uploadTexts}
          />
          <FileUpload
            id="letter"
            variant="compact"
            label={t('fields.letter')}
            optionalLabel={common('optional')}
            helper={t('fields.letterHelper')}
            accept="application/pdf,.pdf"
            file={letter}
            onFileChange={(file) => chooseFile('letter', file)}
            error={uploadError(fileErrors.letter)}
            texts={uploadTexts}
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
        </div>

        {status !== 'idle' ? (
          <Alert tone="error">
            {status === 'invalid' ? t('invalidError') : common('formError')}
          </Alert>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-md border-t border-outline pt-md">
          {step > 0 ? (
            <Button variant="ghost" onClick={() => goTo(step - 1)} disabled={isSubmitting}>
              {t('back')}
            </Button>
          ) : (
            <span aria-hidden />
          )}
          {step < STEPS.length - 1 ? (
            <Button
              // Separate keys: React must not turn this same DOM button into the
              // submit button mid-click, or the click would submit the form.
              key="continue"
              onClick={() => void next()}
              className="px-2xl"
            >
              {t('continue')}
            </Button>
          ) : (
            <Button key="submit" type="submit" className="px-2xl" disabled={isSubmitting}>
              {isSubmitting ? common('sending') : t('submit')}
            </Button>
          )}
        </div>
      </form>
    </>
  );
}
