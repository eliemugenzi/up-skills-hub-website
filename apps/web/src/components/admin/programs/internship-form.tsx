'use client';

import {
  type AdminInternship,
  CONTENT_ICONS,
  formatRwf,
  INTERNSHIP_AREAS_MAX,
  INTERNSHIP_TRACKS,
  INTERNSHIP_LEVELS_MAX,
  INTERNSHIP_STEPS_MAX,
  type InternshipInput,
  internshipInputSchema,
  PROGRAM_NAME_MAX,
} from '@up-skills-hub/shared';
import { ExternalLink, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { type ReactNode, useState } from 'react';
import { FormProvider, get, useFieldArray, useForm } from 'react-hook-form';
import { saveInternshipAction } from '@/app/admin/programs/actions';
import { ItemCard, ItemControls } from '@/components/admin/site/form-fields';
import { schemaResolver } from '@/components/admin/site/section-editor';
import { Alert } from '@/components/ui/alert';
import { Button, buttonVariants } from '@/components/ui/button';
import { describedBy, Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';

/** The form's values: amounts as typed text, an area's fields as one comma-separated line. */
interface InternshipForm {
  name: string;
  shortDescription: string;
  durationNote: string;
  intro: string;
  levels: {
    level: string;
    duration: string;
    programFee: string;
    mentorshipFee: string;
    requirements: string;
  }[];
  steps: { title: string; text: string }[];
  areas: { icon: (typeof CONTENT_ICONS)[number]; title: string; fields: string }[];
}

const amount = (value: string) => {
  const digits = value.replace(/[\s,]/g, '');
  // An empty or malformed box fails the schema's integer check with its message.
  return /^\d+$/.test(digits) ? Number(digits) : Number.NaN;
};

export function toInternshipInput(values: InternshipForm): InternshipInput {
  return {
    name: values.name,
    shortDescription: values.shortDescription,
    durationNote: values.durationNote,
    intro: values.intro,
    levels: values.levels.map((level) => ({
      ...level,
      programFee: amount(level.programFee),
      mentorshipFee: amount(level.mentorshipFee),
    })),
    steps: values.steps,
    areas: values.areas.map((area) => ({
      ...area,
      fields: area.fields.split(',').map((field) => field.trim()),
    })),
  };
}

function toForm(internship: AdminInternship): InternshipForm {
  return {
    name: internship.name,
    shortDescription: internship.shortDescription,
    durationNote: internship.durationNote,
    intro: internship.intro,
    levels: internship.levels.map((level) => ({
      ...level,
      programFee: String(level.programFee),
      mentorshipFee: String(level.mentorshipFee),
    })),
    steps: internship.steps,
    areas: internship.areas.map((area) => ({ ...area, fields: area.fields.join(', ') })),
  };
}

function Section({
  id,
  title,
  helper,
  children,
}: {
  id: string;
  title: string;
  helper?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-lg rounded-lg border border-outline bg-surface p-lg sm:p-xl"
    >
      <div className="flex flex-col gap-xs">
        <h2 id={id} className="text-h4 text-on-surface">
          {title}
        </h2>
        {helper ? <p className="text-body-sm text-on-surface-variant">{helper}</p> : null}
      </div>
      {children}
    </section>
  );
}

/**
 * AD5 Academic Internship tab: the program's name and description, its levels
 * and fees, and the Internship page's introduction, stages and areas. Saving
 * updates the page and the interns' stage list at once.
 */
export function InternshipForm({ internship }: { internship: AdminInternship }) {
  const t = useTranslations('AdminPrograms.internship');
  const tForm = useTranslations('AdminPrograms.form');
  const tCommon = useTranslations('Common');
  const notify = useToast();
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const methods = useForm<InternshipForm>({
    resolver: schemaResolver<InternshipForm>(internshipInputSchema, toInternshipInput),
    defaultValues: toForm(internship),
  });
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = methods;
  const levels = useFieldArray({ control, name: 'levels' });
  const steps = useFieldArray({ control, name: 'steps' });
  const areas = useFieldArray({ control, name: 'areas' });
  const minimumSteps = internship.highestStage ?? 0;

  const error = (name: string) => {
    const found = get(errors, name) as
      { message?: string; root?: { message?: string } } | undefined;
    return found?.message ?? found?.root?.message;
  };

  const submit = handleSubmit(async (values) => {
    setServerError(null);
    const result = await saveInternshipAction(toInternshipInput(values));
    if (result.ok) {
      notify(t('saved'), 'success');
      reset(values);
      router.refresh();
      return;
    }
    for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
      setError(field as keyof InternshipForm, { message });
    }
    setServerError(result.message);
  });

  /** A labelled text box bound to `name`, with its error. */
  const box = (
    name: string,
    label: string,
    options: {
      max: number;
      multiline?: boolean;
      optional?: boolean;
      numeric?: boolean;
      placeholder?: string;
    } = {
      max: 120,
    },
  ) => {
    const id = `internship-${name.replaceAll('.', '-')}`;
    const message = error(name);
    const props = {
      id,
      maxLength: options.max,
      placeholder: options.placeholder,
      'aria-required': options.optional ? undefined : true,
      'aria-invalid': message ? true : undefined,
      'aria-describedby': describedBy(id, { error: message }),
      ...register(name as never),
    };
    return (
      <Field
        id={id}
        label={label}
        error={message}
        required={!options.optional}
        optionalLabel={options.optional ? tCommon('optional') : undefined}
      >
        {options.multiline ? (
          <Textarea rows={3} {...props} />
        ) : (
          <Input
            autoComplete="off"
            inputMode={options.numeric ? 'numeric' : undefined}
            {...props}
          />
        )}
      </Field>
    );
  };

  return (
    <FormProvider {...methods}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-xl">
        {serverError ? <Alert tone="error">{serverError}</Alert> : null}

        <Section id="internship-basics" title={t('basics')}>
          {box('name', t('name'), { max: PROGRAM_NAME_MAX })}
          {box('shortDescription', t('shortDescription'), { max: 400, multiline: true })}
          {box('durationNote', t('durationNote'), {
            max: 120,
            optional: true,
            placeholder: t('durationNotePlaceholder'),
          })}
          {box('intro', t('pageIntro'), { max: 300, multiline: true })}
          {/* FR-ID-06: fixed codes, so shown rather than edited. */}
          <div className="flex flex-col gap-xs">
            <h3 className="text-label text-on-surface">{t('idCodes')}</h3>
            <p className="text-body-sm text-on-surface-variant">
              {t('idCodesHelp', {
                codes: INTERNSHIP_TRACKS.map(
                  (track) => `${tCommon(`internshipTracks.${track}`)} (${track})`,
                ).join(', '),
              })}
            </p>
          </div>
        </Section>

        <Section
          id="internship-levels"
          title={t('levels')}
          helper={t('levelsHelper', { fee: formatRwf(internship.registrationFee) })}
        >
          {levels.fields.map((field, index) => (
            <ItemCard
              key={field.id}
              title={t('level', { number: index + 1 })}
              controls={
                <ItemControls
                  label={t('level', { number: index + 1 })}
                  index={index}
                  count={levels.fields.length}
                  onMove={levels.move}
                  onRemove={levels.fields.length > 1 ? () => levels.remove(index) : undefined}
                />
              }
            >
              <div className="grid gap-md sm:grid-cols-2">
                {box(`levels.${index}.level`, t('levelName'), { max: 80 })}
                {box(`levels.${index}.duration`, t('levelDuration'), { max: 80 })}
                {box(`levels.${index}.programFee`, t('programFee'), { max: 12, numeric: true })}
                {box(`levels.${index}.mentorshipFee`, t('mentorshipFee'), {
                  max: 12,
                  numeric: true,
                })}
              </div>
              {box(`levels.${index}.requirements`, t('levelRequirements'), {
                max: 600,
                multiline: true,
              })}
            </ItemCard>
          ))}
          {error('levels') ? <p className="text-body-sm text-error">{error('levels')}</p> : null}
          {levels.fields.length < INTERNSHIP_LEVELS_MAX ? (
            <Button
              type="button"
              variant="ghost"
              size="compact"
              className="self-start"
              onClick={() =>
                levels.append({
                  level: '',
                  duration: '',
                  programFee: '0',
                  mentorshipFee: '',
                  requirements: '',
                })
              }
            >
              <Plus className="size-4" strokeWidth={1.75} aria-hidden />
              {t('addLevel')}
            </Button>
          ) : null}
        </Section>

        <Section id="internship-steps" title={t('steps')} helper={t('stepsHelper')}>
          {minimumSteps > 0 ? (
            <Alert tone="info">{t('stepsMinimum', { stage: minimumSteps })}</Alert>
          ) : null}
          {steps.fields.map((field, index) => (
            <ItemCard
              key={field.id}
              title={t('step', { number: index + 1 })}
              controls={
                <ItemControls
                  label={t('step', { number: index + 1 })}
                  index={index}
                  count={steps.fields.length}
                  onMove={steps.move}
                  onRemove={
                    steps.fields.length > Math.max(1, minimumSteps)
                      ? () => steps.remove(index)
                      : undefined
                  }
                />
              }
            >
              {box(`steps.${index}.title`, t('stepTitle'), { max: 60 })}
              {box(`steps.${index}.text`, t('stepText'), { max: 300, multiline: true })}
            </ItemCard>
          ))}
          {error('steps') ? <p className="text-body-sm text-error">{error('steps')}</p> : null}
          {steps.fields.length < INTERNSHIP_STEPS_MAX ? (
            <Button
              type="button"
              variant="ghost"
              size="compact"
              className="self-start"
              onClick={() => steps.append({ title: '', text: '' })}
            >
              <Plus className="size-4" strokeWidth={1.75} aria-hidden />
              {t('addStep')}
            </Button>
          ) : null}
        </Section>

        <Section id="internship-areas" title={t('areas')} helper={t('areasHelper')}>
          {areas.fields.map((field, index) => (
            <ItemCard
              key={field.id}
              title={t('area', { number: index + 1 })}
              controls={
                <ItemControls
                  label={t('area', { number: index + 1 })}
                  index={index}
                  count={areas.fields.length}
                  onMove={areas.move}
                  onRemove={areas.fields.length > 1 ? () => areas.remove(index) : undefined}
                />
              }
            >
              <div className="grid gap-md sm:grid-cols-[2fr_1fr]">
                {box(`areas.${index}.title`, t('areaTitle'), { max: 60 })}
                <Field id={`internship-areas-${index}-icon`} label={t('areaIcon')}>
                  <Select
                    id={`internship-areas-${index}-icon`}
                    {...register(`areas.${index}.icon`)}
                  >
                    {CONTENT_ICONS.map((icon) => (
                      <option key={icon} value={icon}>
                        {icon}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <Field
                id={`internship-areas-${index}-fields`}
                label={t('areaFields')}
                helper={t('areaFieldsHelper')}
                error={error(`areas.${index}.fields`)}
                required
              >
                <Input
                  id={`internship-areas-${index}-fields`}
                  autoComplete="off"
                  aria-required
                  aria-invalid={error(`areas.${index}.fields`) ? true : undefined}
                  aria-describedby={describedBy(`internship-areas-${index}-fields`, {
                    helper: true,
                    error: error(`areas.${index}.fields`),
                  })}
                  {...register(`areas.${index}.fields`)}
                />
              </Field>
            </ItemCard>
          ))}
          {error('areas') ? <p className="text-body-sm text-error">{error('areas')}</p> : null}
          {areas.fields.length < INTERNSHIP_AREAS_MAX ? (
            <Button
              type="button"
              variant="ghost"
              size="compact"
              className="self-start"
              onClick={() => areas.append({ icon: 'globe', title: '', fields: '' })}
            >
              <Plus className="size-4" strokeWidth={1.75} aria-hidden />
              {t('addArea')}
            </Button>
          ) : null}
        </Section>

        <div className="flex flex-col gap-md rounded-lg border border-outline bg-surface p-lg sm:flex-row sm:items-center sm:justify-between lg:sticky lg:bottom-0">
          <p className="text-body-sm text-on-surface-variant" aria-live="polite">
            {isDirty ? tForm('unsaved') : null}
          </p>
          <div className="flex flex-col-reverse gap-sm sm:flex-row">
            <a
              href="/internship"
              target="_blank"
              rel="noopener"
              className={buttonVariants({ variant: 'ghost' })}
            >
              <ExternalLink className="size-5" strokeWidth={1.75} aria-hidden />
              {t('preview')}
            </a>
            <Button
              type="button"
              variant="ghost"
              disabled={!isDirty || isSubmitting}
              onClick={() => reset(toForm(internship))}
            >
              {tForm('discard')}
            </Button>
            <Button type="submit" disabled={!isDirty || isSubmitting}>
              {isSubmitting ? t('saving') : t('save')}
            </Button>
          </div>
        </div>
      </form>
    </FormProvider>
  );
}
