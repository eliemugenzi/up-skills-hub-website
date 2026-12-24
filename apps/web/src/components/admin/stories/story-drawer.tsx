'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  type AdminStory,
  STORY_NAME_MAX,
  STORY_QUOTE_MAX,
  storyInputSchema,
  type StoryInput,
  StoryType,
} from '@up-skills-hub/shared';
import { Pencil, Upload } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { saveStoryAction } from '@/app/admin/stories/actions';
import { ImageField, imageProblem } from '@/components/admin/content/image-field';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog } from '@/components/ui/dialog';
import { describedBy, Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';

const OTHER = '__other__';
type ImageKey = 'photo' | 'image';
const TEXT_FIELDS = ['name', 'program', 'currentRole', 'cohort', 'tag', 'quote'] as const;

/**
 * AD12 "Upload testimonial" / "Edit story" drawer. "Save as hidden" keeps it
 * off the website; "Publish" shows it, which needs the person's consent
 * (checked here and again by the API).
 */
export function StoryDrawer({
  story,
  type,
  programs,
}: {
  story?: AdminStory;
  /** The tab a new story is added from. */
  type: StoryType;
  /** Published program names, for the Program list. */
  programs: string[];
}) {
  const t = useTranslations('AdminStories');
  const tc = useTranslations('AdminContent');
  const tCommon = useTranslations('Common');
  const notify = useToast();
  const [open, setOpen] = useState(false);
  const [files, setFiles] = useState<Record<ImageKey, File | null>>({ photo: null, image: null });
  const [fileErrors, setFileErrors] = useState<Partial<Record<ImageKey, string>>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const id = story ? `story-${story.id}` : `story-new-${type.toLowerCase()}`;
  const defaults: StoryInput = {
    type: story?.type ?? type,
    name: story?.name ?? '',
    program: story?.course ?? '',
    currentRole: story?.currentRole ?? '',
    cohort: story?.cohort ?? '',
    tag: story?.tag ?? '',
    quote: story?.quote ?? '',
    featured: story?.featured ?? false,
    visible: story?.visible ?? false,
    consent: Boolean(story?.consentAt),
  };
  const [other, setOther] = useState(Boolean(story && !programs.includes(story.course)));
  const {
    register,
    handleSubmit,
    reset,
    setError,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<StoryInput>({ resolver: zodResolver(storyInputSchema), defaultValues: defaults });
  const [program, quote] = useWatch({ control, name: ['program', 'quote'] });

  const close = () => {
    setOpen(false);
    setServerError(null);
    setFiles({ photo: null, image: null });
    setFileErrors({});
    setOther(Boolean(story && !programs.includes(story.course)));
    reset(defaults);
  };

  const choose = (key: ImageKey) => (file: File | null) => {
    const problem = file ? imageProblem(file) : null;
    setFileErrors((current) => ({
      ...current,
      [key]: problem ? tc(problem === 'type' ? 'imageType' : 'imageSize') : undefined,
    }));
    setFiles((current) => ({ ...current, [key]: problem ? null : file }));
  };

  const save = (visible: boolean) => {
    setValue('visible', visible);
    return handleSubmit(async (values) => {
      setServerError(null);
      const form = new FormData();
      if (files.photo) form.set('photo', files.photo);
      if (files.image) form.set('image', files.image);
      const result = await saveStoryAction(story?.id ?? null, values, form);
      if (result.ok) {
        notify(t(story ? 'drawer.saved' : 'drawer.added', { name: values.name.trim() }), 'success');
        setOpen(false);
        setFiles({ photo: null, image: null });
        if (!story) {
          reset(defaults);
          setOther(false);
        }
        return;
      }
      for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
        if (field === 'photo' || field === 'image') {
          setFileErrors((current) => ({ ...current, [field]: message }));
        } else if (field === 'consent' || (TEXT_FIELDS as readonly string[]).includes(field)) {
          setError(field as (typeof TEXT_FIELDS)[number] | 'consent', { message });
        }
      }
      setServerError(result.message);
    })();
  };

  const text = (
    field: 'name' | 'currentRole' | 'cohort' | 'tag',
    options: { required?: boolean; max: number; placeholder?: string },
  ) => {
    const fieldId = `${id}-${field}`;
    const error = errors[field]?.message;
    return (
      <Field
        id={fieldId}
        label={t(`drawer.${field}`)}
        error={error}
        required={options.required}
        optionalLabel={options.required ? undefined : tCommon('optional')}
      >
        <Input
          id={fieldId}
          autoComplete="off"
          maxLength={options.max}
          placeholder={options.placeholder}
          aria-required={options.required || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(fieldId, { error })}
          {...register(field)}
        />
      </Field>
    );
  };

  const programError = errors.program?.message;
  const quoteError = errors.quote?.message;

  return (
    <>
      {story ? (
        <Button
          type="button"
          variant="secondary"
          size="compact"
          aria-label={t('drawer.editFor', { name: story.name })}
          onClick={() => setOpen(true)}
        >
          <Pencil className="size-4" strokeWidth={1.75} aria-hidden />
          {tc('edit')}
        </Button>
      ) : (
        <Button type="button" onClick={() => setOpen(true)}>
          <Upload className="size-5" strokeWidth={1.75} aria-hidden />
          {t('drawer.add')}
        </Button>
      )}
      <Dialog
        open={open}
        onClose={close}
        title={t(story ? 'drawer.editTitle' : 'drawer.addTitle')}
        closeLabel={tc('close')}
        variant="side"
      >
        <form
          onSubmit={(event) => event.preventDefault()}
          noValidate
          className="flex flex-col gap-lg"
        >
          {serverError ? <Alert tone="error">{serverError}</Alert> : null}
          <Field id={`${id}-type`} label={t('drawer.kind')}>
            <Select id={`${id}-type`} {...register('type')}>
              <option value={StoryType.TESTIMONIAL}>{t('tabs.testimonials')}</option>
              <option value={StoryType.INTERNSHIP}>{t('tabs.internships')}</option>
            </Select>
          </Field>
          <ImageField
            id={`${id}-image`}
            label={t('drawer.image')}
            helper={t('drawer.imageHelper')}
            currentUrl={story?.imageUrl ?? null}
            currentLabel={t('drawer.currentImage')}
            file={files.image}
            onFileChange={choose('image')}
            error={fileErrors.image}
            fit="contain"
          />
          <ImageField
            id={`${id}-photo`}
            label={t('drawer.photo')}
            helper={t('drawer.photoHelper')}
            currentUrl={story?.photoUrl ?? null}
            currentLabel={t('drawer.currentPhoto')}
            file={files.photo}
            onFileChange={choose('photo')}
            error={fileErrors.photo}
            fit="contain"
          />
          {text('name', { required: true, max: STORY_NAME_MAX })}
          <Field
            id={`${id}-program`}
            label={t('drawer.program')}
            error={other ? undefined : programError}
            required
          >
            <Select
              id={`${id}-program`}
              value={other ? OTHER : programs.includes(program) ? program : ''}
              aria-required
              aria-invalid={!other && programError ? true : undefined}
              aria-describedby={describedBy(`${id}-program`, {
                error: other ? undefined : programError,
              })}
              onChange={(event) => {
                const value = event.target.value;
                setOther(value === OTHER);
                setValue('program', value === OTHER ? '' : value, {
                  shouldValidate: Boolean(errors.program),
                });
              }}
            >
              <option value="">{t('drawer.programChoose')}</option>
              {programs.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
              <option value={OTHER}>{t('drawer.programOther')}</option>
            </Select>
          </Field>
          {other ? (
            <Field
              id={`${id}-program-other`}
              label={t('drawer.programOtherLabel')}
              error={programError}
              required
            >
              <Input
                id={`${id}-program-other`}
                autoComplete="off"
                maxLength={120}
                aria-required
                aria-invalid={programError ? true : undefined}
                aria-describedby={describedBy(`${id}-program-other`, { error: programError })}
                {...register('program')}
              />
            </Field>
          ) : null}
          {text('currentRole', { max: 120, placeholder: t('drawer.currentRolePlaceholder') })}
          <div className="grid gap-lg sm:grid-cols-2">
            {text('cohort', { max: 40, placeholder: t('drawer.cohortPlaceholder') })}
            {text('tag', { max: 40, placeholder: t('drawer.tagPlaceholder') })}
          </div>
          <Field
            id={`${id}-quote`}
            label={t('drawer.quote')}
            helper={t('drawer.quoteCount', { count: quote.length, max: STORY_QUOTE_MAX })}
            error={quoteError}
            required
          >
            <Textarea
              id={`${id}-quote`}
              rows={4}
              maxLength={STORY_QUOTE_MAX}
              aria-required
              aria-invalid={quoteError ? true : undefined}
              aria-describedby={describedBy(`${id}-quote`, { helper: true, error: quoteError })}
              {...register('quote')}
            />
          </Field>
          <div className="flex flex-col gap-xs">
            <Checkbox
              id={`${id}-consent`}
              label={t('drawer.consent')}
              aria-invalid={errors.consent ? true : undefined}
              aria-describedby={`${id}-consent-helper`}
              {...register('consent')}
            />
            <p
              id={`${id}-consent-helper`}
              className={
                errors.consent
                  ? 'pl-2xl text-body-sm text-error'
                  : 'pl-2xl text-body-sm text-on-surface-variant'
              }
            >
              {errors.consent?.message ?? t('drawer.consentHelper')}
            </p>
          </div>
          <Checkbox id={`${id}-featured`} label={t('drawer.featured')} {...register('featured')} />
          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={close}>
              {tc('cancel')}
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={isSubmitting}
              onClick={() => void save(false)}
            >
              {t('drawer.saveHidden')}
            </Button>
            <Button type="button" disabled={isSubmitting} onClick={() => void save(true)}>
              {isSubmitting ? t('drawer.saving') : t('drawer.publish')}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
