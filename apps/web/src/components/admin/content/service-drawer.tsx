'use client';

import {
  type AdminService,
  CONTENT_ICONS,
  SERVICE_BENEFIT_MAX,
  SERVICE_BENEFITS_MAX,
  SERVICE_DESCRIPTION_MAX,
  SERVICE_NAME_MAX,
  SERVICE_SUMMARY_MAX,
  type UpdateServiceInput,
  updateServiceSchema,
} from '@up-skills-hub/shared';
import { Pencil, Plus, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { type FieldErrors, type Resolver, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { serviceImageAction, updateServiceAction } from '@/app/admin/services/actions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ContentIcon } from '@/components/ui/content-icon';
import { Dialog } from '@/components/ui/dialog';
import { describedBy, Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/cn';
import { ImageField, imageProblem } from './image-field';

type FormValues = {
  name: string;
  icon: AdminService['icon'];
  summary: string;
  description: string;
  /** One object per box, as useFieldArray needs; sent as plain strings. */
  benefits: { text: string }[];
};

const toInput = (values: FormValues): UpdateServiceInput => ({
  ...values,
  benefits: values.benefits.map((benefit) => benefit.text),
});

/** Checks the form with the shared schema the API uses; the first problem per field is shown. */
const resolver: Resolver<FormValues> = async (values) => {
  const parsed = updateServiceSchema.safeParse(toInput(values));
  if (parsed.success) return { values, errors: {} };
  const errors: Record<string, { type: string; message: string }> = {};
  for (const issue of parsed.error.issues) {
    const key = String(issue.path[0]);
    errors[key] ??= { type: issue.code, message: issue.message };
  }
  return { values: {}, errors: errors as FieldErrors<FormValues> };
};

const toForm = (service: AdminService): FormValues => ({
  name: service.name,
  icon: service.icon,
  summary: service.summary,
  description: service.description,
  benefits: service.benefits.map((text) => ({ text })),
});

/**
 * AD13 "Edit service" drawer (FR-ADM-08): name, icon, short and full
 * description, up to six benefits and the photo. The slug is fixed. The
 * text and the photo are saved together; a new photo is uploaded first.
 */
export function ServiceDrawer({ service }: { service: AdminService }) {
  const t = useTranslations('AdminContent');
  const notify = useToast();
  const [open, setOpen] = useState(false);
  const [image, setImage] = useState<File | null>(null);
  const [imageError, setImageError] = useState<string | undefined>();
  const [serverError, setServerError] = useState<string | null>(null);
  const id = `service-${service.slug}`;
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver,
    defaultValues: toForm(service),
  });
  const benefits = useFieldArray({ control, name: 'benefits' });
  const icon = useWatch({ control, name: 'icon' });

  const close = () => {
    setOpen(false);
    setServerError(null);
    setImage(null);
    setImageError(undefined);
    reset(toForm(service));
  };

  const chooseImage = (file: File | null) => {
    const problem = file ? imageProblem(file) : null;
    setImageError(problem ? t(problem === 'type' ? 'imageType' : 'imageSize') : undefined);
    setImage(problem ? null : file);
  };

  const submit = handleSubmit(async (values) => {
    setServerError(null);
    const input = toInput(values);
    if (image) {
      const form = new FormData();
      form.set('image', image);
      const uploaded = await serviceImageAction(service.slug, form);
      if (!uploaded.ok) {
        setImageError(uploaded.fieldErrors?.image ?? uploaded.message);
        return;
      }
    }
    const result = await updateServiceAction(service.slug, input);
    if (result.ok) {
      notify(t('serviceDrawer.saved', { name: input.name.trim() }), 'success');
      setOpen(false);
      setImage(null);
      return;
    }
    for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
      if (['name', 'icon', 'summary', 'description', 'benefits'].includes(field)) {
        setError(field as keyof FormValues, { message });
      }
    }
    setServerError(result.message);
  });

  const field = (name: 'name' | 'summary' | 'description') => ({
    id: `${id}-${name}`,
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': describedBy(`${id}-${name}`, { error: errors[name] }),
  });
  const benefitsError = errors.benefits?.message ?? errors.benefits?.root?.message;

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size="compact"
        aria-label={t('editFor', { name: service.name })}
        onClick={() => setOpen(true)}
      >
        <Pencil className="size-4" strokeWidth={1.75} aria-hidden />
        {t('edit')}
      </Button>
      <Dialog
        open={open}
        onClose={close}
        title={t('serviceDrawer.title')}
        closeLabel={t('close')}
        variant="side"
      >
        <form onSubmit={submit} noValidate className="flex flex-col gap-lg">
          {serverError ? <Alert tone="error">{serverError}</Alert> : null}
          <Field
            id={`${id}-name`}
            label={t('serviceDrawer.name')}
            error={errors.name?.message}
            required
          >
            <Input
              maxLength={SERVICE_NAME_MAX}
              aria-required
              {...field('name')}
              {...register('name')}
            />
          </Field>
          <fieldset className="flex flex-col gap-sm">
            <legend className="pb-xs text-label text-on-surface">
              {t('serviceDrawer.icon')}
              <span className="text-error" aria-hidden>
                {' *'}
              </span>
            </legend>
            <div className="flex flex-wrap gap-xs">
              {CONTENT_ICONS.map((name) => (
                <label
                  key={name}
                  title={name.replace(/-/g, ' ')}
                  className={cn(
                    'flex size-11 cursor-pointer items-center justify-center rounded-md border transition-colors duration-120 ease-out has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary',
                    icon === name
                      ? 'border-primary bg-primary-container text-on-primary-container'
                      : 'border-outline bg-surface text-on-surface-variant hover:bg-surface-alt',
                  )}
                >
                  <input
                    type="radio"
                    value={name}
                    className="sr-only"
                    aria-label={name.replace(/-/g, ' ')}
                    {...register('icon')}
                  />
                  <ContentIcon name={name} className="size-5" />
                </label>
              ))}
            </div>
          </fieldset>
          <Field
            id={`${id}-summary`}
            label={t('serviceDrawer.summary')}
            helper={t('serviceDrawer.summaryHelper')}
            error={errors.summary?.message}
            required
          >
            <Input
              maxLength={SERVICE_SUMMARY_MAX}
              aria-required
              {...field('summary')}
              aria-describedby={describedBy(`${id}-summary`, {
                error: errors.summary,
                helper: true,
              })}
              {...register('summary')}
            />
          </Field>
          <Field
            id={`${id}-description`}
            label={t('serviceDrawer.description')}
            error={errors.description?.message}
            required
          >
            <Textarea
              rows={5}
              maxLength={SERVICE_DESCRIPTION_MAX}
              aria-required
              {...field('description')}
              {...register('description')}
            />
          </Field>
          <fieldset className="flex flex-col gap-sm">
            <legend className="pb-xs text-label text-on-surface">
              {t('serviceDrawer.benefits')}
            </legend>
            <p className="text-caption text-on-surface-variant">
              {t('serviceDrawer.benefitsHelper')}
            </p>
            {benefits.fields.map((item, index) => (
              <div key={item.id} className="flex items-center gap-sm">
                <Input
                  aria-label={t('serviceDrawer.benefit', { number: index + 1 })}
                  maxLength={SERVICE_BENEFIT_MAX}
                  {...register(`benefits.${index}.text`)}
                />
                <button
                  type="button"
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-on-surface-variant hover:bg-surface-alt focus-ring"
                  aria-label={t('serviceDrawer.removeBenefit', { number: index + 1 })}
                  onClick={() => benefits.remove(index)}
                >
                  <X className="size-5" strokeWidth={1.75} aria-hidden />
                </button>
              </div>
            ))}
            {benefitsError ? (
              <p role="alert" className="text-caption text-error">
                {benefitsError}
              </p>
            ) : null}
            {benefits.fields.length < SERVICE_BENEFITS_MAX ? (
              <Button
                type="button"
                variant="ghost"
                size="compact"
                className="self-start"
                onClick={() => benefits.append({ text: '' })}
              >
                <Plus className="size-4" strokeWidth={1.75} aria-hidden />
                {t('serviceDrawer.addBenefit')}
              </Button>
            ) : null}
          </fieldset>
          <ImageField
            id={`${id}-image`}
            label={t('serviceDrawer.image')}
            helper={t('imageHelper')}
            currentUrl={service.imageUrl}
            currentLabel={t('serviceDrawer.currentImage')}
            file={image}
            onFileChange={chooseImage}
            error={imageError}
          />
          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={close}>
              {t('cancel')}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? t('serviceDrawer.saving') : t('serviceDrawer.save')}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
