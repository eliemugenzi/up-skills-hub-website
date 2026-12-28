'use client';

import {
  type AdminProgram,
  CONTENT_ICONS,
  COURSE_MODES,
  type CourseMode,
  formatRwf,
  PROGRAM_FAQS_MAX,
  PROGRAM_LIST_MAX,
  PROGRAM_NAME_MAX,
  PROGRAM_OPTIONS_MAX,
  PROGRAM_SLUG_MAX,
  type ProgramInput,
  programInputSchema,
  slugFrom,
  suggestProgramCode,
  type TrainingCategory,
} from '@up-skills-hub/shared';
import { ExternalLink, Plus, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { type ReactNode, useState } from 'react';
import { FormProvider, get, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { saveProgramAction } from '@/app/admin/programs/actions';
import { schemaResolver } from '@/components/admin/site/section-editor';
import { Alert } from '@/components/ui/alert';
import { Button, buttonVariants } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ContentIcon } from '@/components/ui/content-icon';
import { describedBy, Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import { TRAINING_CATEGORIES } from './categories';
import { ListEditor } from './list-editor';

type Line = { value: string };
const LISTS = ['skillsLearned', 'jobs', 'tools', 'businessIdeas', 'requirements'] as const;
type ListName = (typeof LISTS)[number];

/** The form's values: lists as `{ value }` boxes, numbers as typed text, one schedule per mode. */
export interface ProgramForm {
  name: string;
  slug: string;
  code: string;
  category: TrainingCategory;
  icon: (typeof CONTENT_ICONS)[number];
  shortDescription: string;
  overview: string;
  level: string;
  toBeConfirmed: boolean;
  fee: string;
  paymentFrequency: 'MONTHLY' | 'ONCE';
  durationValue: string;
  durationUnit: 'MONTHS' | 'WEEKS';
  modes: CourseMode[];
  schedule: Record<CourseMode, { days: string; time: string; location: string }>;
  startAnytime: boolean;
  skillsLearned: Line[];
  jobs: Line[];
  tools: Line[];
  businessIdeas: Line[];
  requirements: Line[];
  faqs: { question: string; answer: string }[];
  hasOptions: boolean;
  optionsKind: 'LEVELS' | 'EXAMS';
  options: { id: string | null; label: string; code: string; visible: boolean; inUse: boolean }[];
}

/** An empty code box means "none" (FR-ID-06). */
const toCode = (value: string) => value.trim().toUpperCase() || null;
/** Shows a code as it will be saved (FD, not fd) while the Admin types. */
const upperCaseInput = (event: React.ChangeEvent<HTMLInputElement>) => {
  const input = event.target;
  const caret = input.selectionStart;
  input.value = input.value.toUpperCase();
  if (caret !== null) input.setSelectionRange(caret, caret);
};

const toNumber = (value: string) => {
  const digits = value.replace(/[\s,]/g, '');
  return digits === '' || !/^\d+$/.test(digits) ? null : Number(digits);
};

/** What the API takes (programInputSchema) from the form's values. */
export function toProgramInput(values: ProgramForm): ProgramInput {
  const fee = toNumber(values.fee);
  const length = toNumber(values.durationValue);
  return {
    name: values.name,
    slug: values.slug,
    code: toCode(values.code),
    category: values.category,
    icon: values.icon,
    shortDescription: values.shortDescription,
    overview: values.overview,
    level: values.level,
    toBeConfirmed: values.toBeConfirmed,
    fee: values.toBeConfirmed ? null : fee,
    paymentFrequency: values.paymentFrequency,
    duration: values.toBeConfirmed || !length ? null : { value: length, unit: values.durationUnit },
    modes: values.modes,
    schedule: values.modes
      .map((mode) => ({ mode, ...values.schedule[mode] }))
      .filter((row) => row.days || row.time || row.location),
    startAnytime: values.startAnytime,
    ...(Object.fromEntries(
      LISTS.map((list) => [list, values[list].map((line) => line.value)]),
    ) as Record<ListName, string[]>),
    faqs: values.faqs,
    options: values.hasOptions
      ? {
          kind: values.optionsKind,
          items: values.options.map(({ id, label, code, visible }) => ({
            id,
            label,
            code: values.optionsKind === 'LEVELS' ? toCode(code) : null,
            visible,
          })),
        }
      : null,
  };
}

function toForm(program: AdminProgram | null): ProgramForm {
  const schedule = (mode: CourseMode) => {
    const row = program?.schedule.find((item) => item.mode === mode);
    return { days: row?.days ?? '', time: row?.time ?? '', location: row?.location ?? '' };
  };
  const lines = (items: string[] = []) => items.map((value) => ({ value }));
  return {
    name: program?.name ?? '',
    slug: program?.slug ?? '',
    code: program?.code ?? '',
    category: program?.category ?? 'SOFTWARE_DEVELOPMENT',
    icon: program?.icon ?? 'code',
    shortDescription: program?.shortDescription ?? '',
    overview: program?.overview ?? '',
    level: program?.level ?? '',
    toBeConfirmed: program ? program.fee === null && program.duration === null : false,
    fee: program?.fee?.toString() ?? '',
    paymentFrequency: program?.paymentFrequency ?? 'MONTHLY',
    durationValue: program?.duration?.value.toString() ?? '',
    durationUnit: program?.duration?.unit ?? 'MONTHS',
    modes: program?.modes ?? ['ONSITE'],
    schedule: { ONLINE: schedule('ONLINE'), ONSITE: schedule('ONSITE') },
    startAnytime: program?.startAnytime ?? true,
    skillsLearned: lines(program?.skillsLearned),
    jobs: lines(program?.jobs),
    tools: lines(program?.tools),
    businessIdeas: lines(program?.businessIdeas),
    requirements: lines(program?.requirements),
    faqs: program?.faqs ?? [],
    hasOptions: Boolean(program?.options),
    optionsKind: program?.options?.kind ?? 'LEVELS',
    options:
      program?.options?.items.map(({ id, label, code, visible, inUse }) => ({
        id,
        label,
        code: code ?? '',
        visible,
        inUse,
      })) ?? [],
  };
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-lg rounded-lg border border-outline bg-surface p-lg sm:p-xl"
    >
      <h2 id={id} className="text-h4 text-on-surface">
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * AD5 program edit page form (and "Add program"): Basics, Fees & duration,
 * Content, Options, Mode & schedule. Saving sends everything at once; the
 * files and publishing are separate controls beside the form.
 */
export function ProgramForm({
  program,
  registrationFee,
  aside,
  takenCodes = [],
}: {
  program: AdminProgram | null;
  registrationFee: number;
  /** The Files and Visibility panels, shown after the form's sections. */
  aside?: ReactNode;
  /** Codes other programs use, so the one made from a new program's name is free. */
  takenCodes?: string[];
}) {
  const t = useTranslations('AdminPrograms.form');
  const tCategory = useTranslations('CourseCard.categories');
  const tModes = useTranslations('AdminPrograms.modes');
  const tCommon = useTranslations('Common');
  const notify = useToast();
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [slugEdited, setSlugEdited] = useState(Boolean(program));
  // FR-ID-06: a new program's code follows its name until the Admin types one.
  const [codeEdited, setCodeEdited] = useState(Boolean(program?.code));
  const methods = useForm<ProgramForm>({
    resolver: schemaResolver<ProgramForm>(programInputSchema, toProgramInput),
    defaultValues: toForm(program),
  });
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    setError,
    control,
    formState: { errors, isSubmitting, isDirty },
  } = methods;
  const [
    slug,
    toBeConfirmed,
    frequency,
    fee,
    durationValue,
    durationUnit,
    modes,
    hasOptions,
    icon,
    code,
    optionsKind,
  ] = useWatch({
    control,
    name: [
      'slug',
      'toBeConfirmed',
      'paymentFrequency',
      'fee',
      'durationValue',
      'durationUnit',
      'modes',
      'hasOptions',
      'icon',
      'code',
      'optionsKind',
    ],
  });
  const faqs = useFieldArray({ control, name: 'faqs' });
  const options = useFieldArray({ control, name: 'options' });
  const slugLocked = program?.slugLocked ?? false;
  const codeLocked = program?.codeLocked ?? false;

  const error = (name: string) => (get(errors, name) as { message?: string } | undefined)?.message;

  const submit = handleSubmit(async (values) => {
    setServerError(null);
    const result = await saveProgramAction(program?.id ?? null, toProgramInput(values));
    if (result.ok) {
      notify(t(program ? 'saved' : 'created', { name: values.name.trim() }), 'success');
      if (program) {
        reset(values);
        router.refresh();
      } else {
        router.push(`/admin/programs/${result.id}`);
      }
      return;
    }
    for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
      setError(field as keyof ProgramForm, { message });
    }
    setServerError(result.message);
  });

  const text = (
    name: 'name' | 'shortDescription' | 'overview' | 'level',
    options: {
      required?: boolean;
      max: number;
      multiline?: boolean;
      helper?: string;
      placeholder?: string;
    },
  ) => {
    const id = `program-${name}`;
    const message = error(name);
    const props = {
      id,
      maxLength: options.max,
      placeholder: options.placeholder,
      'aria-required': options.required || undefined,
      'aria-invalid': message ? true : undefined,
      'aria-describedby': describedBy(id, { helper: options.helper, error: message }),
    };
    return (
      <Field
        id={id}
        label={t(name)}
        helper={options.helper}
        error={message}
        required={options.required}
        optionalLabel={options.required ? undefined : tCommon('optional')}
      >
        {options.multiline ? (
          <Textarea rows={4} {...props} {...register(name)} />
        ) : (
          <Input
            autoComplete="off"
            {...props}
            {...register(name, {
              onChange:
                name === 'name'
                  ? (event) => {
                      const value = event.target.value;
                      if (!slugEdited && !slugLocked) setValue('slug', slugFrom(value));
                      if (!codeEdited && !codeLocked) {
                        setValue('code', value.trim() ? suggestProgramCode(value, takenCodes) : '');
                      }
                    }
                  : undefined,
            })}
          />
        )}
      </Field>
    );
  };

  const feeNumber = toNumber(fee);
  const months = durationUnit === 'MONTHS' ? toNumber(durationValue) : null;
  const estimate =
    toBeConfirmed || feeNumber === null
      ? null
      : frequency === 'ONCE'
        ? t('estimateOnce', { fee: formatRwf(feeNumber), registration: formatRwf(registrationFee) })
        : months
          ? t('estimate', {
              total: formatRwf(feeNumber * months),
              months,
              fee: formatRwf(feeNumber),
              registration: formatRwf(registrationFee),
            })
          : null;

  return (
    <FormProvider {...methods}>
      <form
        onSubmit={submit}
        noValidate
        className="grid items-start gap-xl xl:grid-cols-[minmax(0,1fr)_22rem]"
      >
        {serverError ? (
          <div className="xl:col-span-2">
            <Alert tone="error">{serverError}</Alert>
          </div>
        ) : null}
        <div className="flex min-w-0 flex-col gap-xl">
          <Section id="program-basics" title={t('basics')}>
            {text('name', { required: true, max: PROGRAM_NAME_MAX })}
            <Field
              id="program-slug"
              label={t('slug')}
              helper={slugLocked ? t('slugLocked') : t('slugHelper', { slug: slug || '…' })}
              error={error('slug')}
              required={!slugLocked}
            >
              <Input
                id="program-slug"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={PROGRAM_SLUG_MAX}
                readOnly={slugLocked}
                aria-readonly={slugLocked || undefined}
                aria-invalid={error('slug') ? true : undefined}
                aria-describedby={describedBy('program-slug', {
                  helper: true,
                  error: error('slug'),
                })}
                {...register('slug', { onChange: () => setSlugEdited(true) })}
              />
            </Field>
            <Field
              id="program-code"
              label={t('code')}
              helper={
                codeLocked
                  ? t('codeLocked')
                  : t(codeEdited ? 'codeHelper' : 'codeHelperAuto', {
                      code: toCode(code ?? '') ?? 'FD',
                    })
              }
              error={error('code')}
              className="sm:w-80"
            >
              <Input
                id="program-code"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={4}
                readOnly={codeLocked}
                aria-readonly={codeLocked || undefined}
                aria-invalid={error('code') ? true : undefined}
                aria-describedby={describedBy('program-code', {
                  helper: true,
                  error: error('code'),
                })}
                {...register('code', {
                  onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
                    upperCaseInput(event);
                    // Emptied: back to following the name (the API also makes one).
                    setCodeEdited(Boolean(event.target.value.trim()));
                  },
                })}
              />
            </Field>
            <div className="grid gap-lg sm:grid-cols-2">
              <Field id="program-category" label={t('category')}>
                <Select id="program-category" {...register('category')}>
                  {TRAINING_CATEGORIES.map((key) => (
                    <option key={key} value={key}>
                      {tCategory(key)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field id="program-icon" label={t('icon')}>
                <div className="flex items-center gap-sm">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
                    <ContentIcon name={icon} className="size-5" />
                  </span>
                  <Select id="program-icon" className="min-w-0 flex-1" {...register('icon')}>
                    {CONTENT_ICONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </Select>
                </div>
              </Field>
            </div>
            {text('shortDescription', {
              required: true,
              max: 400,
              multiline: true,
              helper: t('shortDescriptionHelper'),
            })}
            {text('overview', { max: 3000, multiline: true })}
            {text('level', { max: 80, placeholder: t('levelPlaceholder') })}
          </Section>

          <Section id="program-fees" title={t('fees')}>
            <Checkbox id="program-tbc" label={t('toBeConfirmed')} {...register('toBeConfirmed')} />
            {toBeConfirmed ? null : (
              <>
                <fieldset className="flex flex-col gap-sm">
                  <legend className="text-label text-on-surface">{t('frequency')}</legend>
                  <div className="flex flex-wrap gap-lg">
                    {(['MONTHLY', 'ONCE'] as const).map((value) => (
                      <label key={value} className="flex min-h-11 items-center gap-sm text-body-md">
                        <input
                          type="radio"
                          value={value}
                          className="size-5 accent-primary focus-ring"
                          {...register('paymentFrequency')}
                        />
                        {t(value)}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div className="grid gap-lg sm:grid-cols-3">
                  <Field id="program-fee" label={t('fee')} error={error('fee')} required>
                    <Input
                      id="program-fee"
                      inputMode="numeric"
                      autoComplete="off"
                      aria-required
                      aria-invalid={error('fee') ? true : undefined}
                      aria-describedby={describedBy('program-fee', { error: error('fee') })}
                      {...register('fee')}
                    />
                  </Field>
                  <Field
                    id="program-duration"
                    label={t('durationValue')}
                    error={error('duration')}
                    required
                  >
                    <Input
                      id="program-duration"
                      inputMode="numeric"
                      autoComplete="off"
                      aria-required
                      aria-invalid={error('duration') ? true : undefined}
                      aria-describedby={describedBy('program-duration', {
                        error: error('duration'),
                      })}
                      {...register('durationValue')}
                    />
                  </Field>
                  <Field id="program-duration-unit" label={t('durationUnit')}>
                    <Select id="program-duration-unit" {...register('durationUnit')}>
                      <option value="MONTHS">{t('MONTHS')}</option>
                      <option value="WEEKS">{t('WEEKS')}</option>
                    </Select>
                  </Field>
                </div>
                {estimate ? (
                  <p className="rounded-md bg-surface-alt p-md text-body-sm text-on-surface-variant">
                    {estimate}
                  </p>
                ) : null}
              </>
            )}
          </Section>

          <Section id="program-content" title={t('content')}>
            {LISTS.map((list) => (
              <ListEditor key={list} name={list} label={t(list)} max={PROGRAM_LIST_MAX} />
            ))}
            <fieldset className="flex flex-col gap-md">
              <legend className="text-label text-on-surface">{t('faqs')}</legend>
              {faqs.fields.map((field, index) => (
                <div
                  key={field.id}
                  role="group"
                  aria-label={t('faq', { number: index + 1 })}
                  className="flex flex-col gap-sm rounded-md border border-outline p-md"
                >
                  <div className="flex items-center justify-between">
                    <span aria-hidden className="text-label text-on-surface">
                      {t('faq', { number: index + 1 })}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="compact"
                      aria-label={t('removeFaq', { number: index + 1 })}
                      onClick={() => faqs.remove(index)}
                    >
                      <X className="size-4" strokeWidth={1.75} aria-hidden />
                    </Button>
                  </div>
                  <Field
                    id={`program-faq-${index}-q`}
                    label={t('question')}
                    error={error(`faqs.${index}.question`)}
                  >
                    <Input
                      id={`program-faq-${index}-q`}
                      maxLength={200}
                      aria-invalid={error(`faqs.${index}.question`) ? true : undefined}
                      {...register(`faqs.${index}.question`)}
                    />
                  </Field>
                  <Field
                    id={`program-faq-${index}-a`}
                    label={t('answer')}
                    error={error(`faqs.${index}.answer`)}
                  >
                    <Textarea
                      id={`program-faq-${index}-a`}
                      rows={3}
                      maxLength={1000}
                      aria-invalid={error(`faqs.${index}.answer`) ? true : undefined}
                      {...register(`faqs.${index}.answer`)}
                    />
                  </Field>
                </div>
              ))}
              {faqs.fields.length < PROGRAM_FAQS_MAX ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="compact"
                  className="self-start"
                  onClick={() => faqs.append({ question: '', answer: '' })}
                >
                  <Plus className="size-4" strokeWidth={1.75} aria-hidden />
                  {t('addFaq')}
                </Button>
              ) : null}
            </fieldset>
          </Section>

          <Section id="program-options" title={t('options')}>
            <p className="text-body-sm text-on-surface-variant">{t('optionsHelper')}</p>
            <Checkbox
              id="program-has-options"
              label={t('hasOptions')}
              {...register('hasOptions')}
            />
            {hasOptions ? (
              <>
                <Field id="program-options-kind" label={t('optionsKind')}>
                  <Select id="program-options-kind" {...register('optionsKind')}>
                    <option value="LEVELS">{t('LEVELS')}</option>
                    <option value="EXAMS">{t('EXAMS')}</option>
                  </Select>
                </Field>
                <ol className="flex flex-col gap-sm">
                  {options.fields.map((field, index) => (
                    <li
                      key={field.id}
                      className="flex flex-col gap-sm rounded-md border border-outline p-md"
                    >
                      <div className="flex flex-col gap-sm sm:flex-row sm:items-center">
                        <Input
                          aria-label={t('option', { number: index + 1 })}
                          aria-invalid={error(`options.items.${index}.label`) ? true : undefined}
                          className="min-w-0 flex-1"
                          maxLength={120}
                          autoComplete="off"
                          {...register(`options.${index}.label`)}
                        />
                        {optionsKind === 'LEVELS' ? (
                          <Input
                            aria-label={t('optionCode', { number: index + 1 })}
                            aria-invalid={error(`options.items.${index}.code`) ? true : undefined}
                            placeholder={t('optionCodePlaceholder')}
                            className="sm:w-24"
                            maxLength={4}
                            autoComplete="off"
                            autoCapitalize="characters"
                            spellCheck={false}
                            {...register(`options.${index}.code`, { onChange: upperCaseInput })}
                          />
                        ) : null}
                        <Checkbox
                          id={`program-option-${index}-visible`}
                          label={t('optionVisible')}
                          {...register(`options.${index}.visible`)}
                        />
                        {field.inUse ? null : (
                          <Button
                            type="button"
                            variant="ghost"
                            size="compact"
                            aria-label={t('removeOption', { number: index + 1 })}
                            onClick={() => options.remove(index)}
                          >
                            <X className="size-4" strokeWidth={1.75} aria-hidden />
                          </Button>
                        )}
                      </div>
                      {field.inUse ? (
                        <p className="text-caption text-on-surface-variant">{t('optionInUse')}</p>
                      ) : null}
                      {error(`options.items.${index}.label`) ? (
                        <p className="text-body-sm text-error">
                          {error(`options.items.${index}.label`)}
                        </p>
                      ) : null}
                      {error(`options.items.${index}.code`) ? (
                        <p className="text-body-sm text-error">
                          {error(`options.items.${index}.code`)}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ol>
                {error('options') || error('options.items') ? (
                  <p className="text-body-sm text-error">
                    {error('options') ?? error('options.items')}
                  </p>
                ) : null}
                {options.fields.length < PROGRAM_OPTIONS_MAX ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="compact"
                    className="self-start"
                    onClick={() =>
                      options.append({ id: null, label: '', code: '', visible: true, inUse: false })
                    }
                  >
                    <Plus className="size-4" strokeWidth={1.75} aria-hidden />
                    {t('addOption')}
                  </Button>
                ) : null}
              </>
            ) : null}
          </Section>
        </div>

        <div className="flex min-w-0 flex-col gap-xl">
          <Section id="program-delivery" title={t('delivery')}>
            <fieldset className="flex flex-col gap-sm">
              <legend className="text-label text-on-surface">{t('modes')}</legend>
              <div className="flex flex-wrap gap-lg">
                {COURSE_MODES.map((mode) => (
                  <Checkbox
                    key={mode}
                    id={`program-mode-${mode}`}
                    value={mode}
                    label={tModes(mode)}
                    {...register('modes')}
                  />
                ))}
              </div>
              {error('modes') ? <p className="text-body-sm text-error">{error('modes')}</p> : null}
            </fieldset>
            {modes.map((mode) => (
              <fieldset
                key={mode}
                className="flex flex-col gap-md rounded-md border border-outline p-md"
              >
                <legend className="px-xs text-label text-on-surface">
                  {t('scheduleFor', { mode: tModes(mode) })}
                </legend>
                <div className="grid gap-md sm:grid-cols-3 xl:grid-cols-1">
                  {(['days', 'time', 'location'] as const).map((part) => (
                    <Field
                      key={part}
                      id={`program-${mode}-${part}`}
                      label={t(part)}
                      optionalLabel={tCommon('optional')}
                    >
                      <Input
                        id={`program-${mode}-${part}`}
                        autoComplete="off"
                        maxLength={part === 'location' ? 120 : 80}
                        placeholder={t(`${part}Placeholder`)}
                        {...register(`schedule.${mode}.${part}`)}
                      />
                    </Field>
                  ))}
                </div>
              </fieldset>
            ))}
            <div className="flex flex-col gap-xs">
              <Checkbox
                id="program-start-anytime"
                label={t('startAnytime')}
                aria-describedby="program-start-anytime-helper"
                {...register('startAnytime')}
              />
              <p
                id="program-start-anytime-helper"
                className="pl-2xl text-body-sm text-on-surface-variant"
              >
                {t('startAnytimeHelper')}
              </p>
            </div>
          </Section>

          {aside}
        </div>

        <div className="flex flex-col gap-md rounded-lg border border-outline bg-surface p-lg sm:flex-row sm:items-center sm:justify-between lg:sticky lg:bottom-0 xl:col-span-2">
          <p className="text-body-sm text-on-surface-variant" aria-live="polite">
            {isDirty ? t('unsaved') : null}
          </p>
          <div className="flex flex-col-reverse gap-sm sm:flex-row">
            {program?.published ? (
              <a
                href={`/courses/${program.slug}`}
                target="_blank"
                rel="noopener"
                className={buttonVariants({ variant: 'ghost' })}
              >
                <ExternalLink className="size-5" strokeWidth={1.75} aria-hidden />
                {t('preview')}
              </a>
            ) : null}
            {program ? (
              <Button
                type="button"
                variant="ghost"
                disabled={!isDirty || isSubmitting}
                onClick={() => reset(toForm(program))}
              >
                {t('discard')}
              </Button>
            ) : null}
            <Button type="submit" disabled={isSubmitting || (Boolean(program) && !isDirty)}>
              {isSubmitting ? t('saving') : t(program ? 'save' : 'create')}
            </Button>
          </div>
        </div>
      </form>
    </FormProvider>
  );
}
