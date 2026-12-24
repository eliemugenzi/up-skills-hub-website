'use client';

import {
  type AdminLeadership,
  LEADERSHIP_QUOTE_MAX,
  leadershipInputSchema,
  type LeadershipInput,
  type Published,
  STORY_NAME_MAX,
} from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { saveLeadershipAction } from '@/app/admin/stories/actions';
import { ImageField, imageProblem } from '@/components/admin/content/image-field';
import { PublishBar } from '@/components/admin/site/section-editor';
import { Alert } from '@/components/ui/alert';
import { Checkbox } from '@/components/ui/checkbox';
import { describedBy, Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

const toDefaults = (message: AdminLeadership): LeadershipInput => ({
  name: message.name,
  role: message.role,
  quote: message.quote,
  visible: message.visible,
});

/** AD12 CEO message: one form, published straight away (FR-STR-02). */
export function LeadershipForm({
  message,
  published,
}: {
  message: AdminLeadership;
  published: Published;
}) {
  const t = useTranslations('AdminStories');
  const tc = useTranslations('AdminContent');
  const notify = useToast();
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoError, setPhotoError] = useState<string | undefined>();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<LeadershipInput>({
    resolver: zodResolver(leadershipInputSchema),
    defaultValues: toDefaults(message),
  });

  const choose = (file: File | null) => {
    const problem = file ? imageProblem(file) : null;
    setPhotoError(problem ? tc(problem === 'type' ? 'imageType' : 'imageSize') : undefined);
    setPhoto(problem ? null : file);
  };

  const submit = handleSubmit(async (values) => {
    setServerError(null);
    const form = new FormData();
    if (photo) form.set('photo', photo);
    const result = await saveLeadershipAction(values, form);
    if (result.ok) {
      notify(t('ceo.saved'), 'success');
      setPhoto(null);
      reset(values);
      return;
    }
    for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
      if (field === 'photo') setPhotoError(message);
      else if (field === 'name' || field === 'role' || field === 'quote') {
        setError(field, { message });
      }
    }
    setServerError(result.message);
  });

  const text = (name: 'name' | 'role', max: number, placeholder?: string) => {
    const id = `ceo-${name}`;
    const error = errors[name]?.message;
    return (
      <Field id={id} label={t(`ceo.${name}`)} error={error}>
        <Input
          id={id}
          autoComplete="off"
          maxLength={max}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, { error })}
          {...register(name)}
        />
      </Field>
    );
  };

  return (
    <form
      onSubmit={submit}
      noValidate
      className="flex max-w-form-wide flex-col rounded-lg border border-outline bg-surface"
    >
      <div className="flex flex-col gap-lg p-lg sm:p-xl">
        <p className="text-body-md text-on-surface-variant">{t('ceo.intro')}</p>
        {serverError ? <Alert tone="error">{serverError}</Alert> : null}
        <ImageField
          id="ceo-photo"
          label={t('ceo.photo')}
          helper={t('ceo.photoHelper')}
          currentUrl={message.photoUrl}
          currentLabel={t('ceo.currentPhoto')}
          file={photo}
          onFileChange={choose}
          error={photoError}
          fit="contain"
        />
        <div className="grid gap-lg sm:grid-cols-2">
          {text('name', STORY_NAME_MAX)}
          {text('role', 120, t('ceo.rolePlaceholder'))}
        </div>
        <Field id="ceo-quote" label={t('ceo.quote')} error={errors.quote?.message}>
          <Textarea
            id="ceo-quote"
            rows={6}
            maxLength={LEADERSHIP_QUOTE_MAX}
            aria-invalid={errors.quote ? true : undefined}
            aria-describedby={describedBy('ceo-quote', { error: errors.quote?.message })}
            {...register('quote')}
          />
        </Field>
        <div className="flex flex-col gap-xs">
          <Checkbox
            id="ceo-visible"
            label={t('ceo.visible')}
            aria-describedby="ceo-visible-helper"
            {...register('visible')}
          />
          <p id="ceo-visible-helper" className="pl-2xl text-body-sm text-on-surface-variant">
            {t('ceo.visibleHelper')}
          </p>
        </div>
      </div>
      <PublishBar
        published={published}
        changed={isDirty || Boolean(photo)}
        submitting={isSubmitting}
        onDiscard={() => {
          reset(toDefaults(message));
          setPhoto(null);
          setPhotoError(undefined);
        }}
      />
    </form>
  );
}
