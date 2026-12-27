'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  RATING_COMMENT_MAX,
  RATING_TAGS,
  type RateInput,
  rateSchema,
  type Rating,
  type RatingDirection,
  type RatingTag,
} from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';
import { type ReactNode, useId, useState, useTransition } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ChoiceChip } from '@/components/ui/choice-chip';
import { describedBy, Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';
import { StarInput } from './star-input';

export type RatingActionResult =
  { ok: true } | { ok: false; message: string; fieldErrors?: Record<string, string> };

/**
 * Stars, "What stood out?" tags and an optional comment (FR-HIR-05), for a
 * new rating or an edit within 48 hours. `extraAction` sits beside the submit
 * button (E5 "Rate later", T5 "Cancel").
 */
export function RatingForm({
  direction,
  rateeName,
  initial,
  action,
  onDone,
  extraAction,
}: {
  direction: RatingDirection;
  rateeName: string;
  initial: Rating | null;
  action: (values: RateInput, edit: boolean) => Promise<RatingActionResult>;
  onDone: (edit: boolean) => void;
  extraAction?: ReactNode;
}) {
  const t = useTranslations('Ratings');
  const id = useId();
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RateInput>({
    resolver: zodResolver(rateSchema) as never,
    defaultValues: {
      stars: initial?.stars ?? (undefined as unknown as number),
      comment: initial?.comment ?? '',
      tags: initial?.tags ?? [],
    },
  });
  const comment = useWatch({ control, name: 'comment' }) ?? '';
  const edit = initial !== null;

  const submit = handleSubmit((values) => {
    setFormError(null);
    startTransition(async () => {
      const result = await action(values, edit);
      if (!result.ok) {
        setFormError(result.message);
        for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
          if (field === 'stars' || field === 'comment' || field === 'tags') {
            setError(field, { message });
          }
        }
        return;
      }
      onDone(edit);
    });
  });

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-lg">
      {formError ? <Alert tone="error">{formError}</Alert> : null}
      <Controller
        control={control}
        name="stars"
        render={({ field }) => (
          <StarInput
            value={field.value as number | undefined}
            onChange={field.onChange}
            error={errors.stars ? t('stars.required') : undefined}
          />
        )}
      />
      <Controller
        control={control}
        name="tags"
        render={({ field }) => {
          const chosen = (field.value ?? []) as RatingTag[];
          return (
            <fieldset className="flex flex-col gap-sm">
              <legend className="mb-sm text-label text-on-surface">
                {t('tags.legend')}{' '}
                <span className="font-normal text-on-surface-variant">{t('optional')}</span>
              </legend>
              <div className="flex flex-wrap gap-sm">
                {RATING_TAGS[direction].map((tag) => (
                  <ChoiceChip
                    key={tag}
                    id={`${id}-${tag}`}
                    type="checkbox"
                    label={t(`tags.${tag}`)}
                    checked={chosen.includes(tag)}
                    onChange={(event) =>
                      field.onChange(
                        event.target.checked
                          ? [...chosen, tag]
                          : chosen.filter((item) => item !== tag),
                      )
                    }
                  />
                ))}
              </div>
            </fieldset>
          );
        }}
      />
      <Field
        id={`${id}-comment`}
        label={t('comment')}
        optionalLabel={t('optional')}
        helper={t('count', { count: comment.length, max: RATING_COMMENT_MAX })}
        error={errors.comment?.message}
      >
        <Textarea
          id={`${id}-comment`}
          rows={4}
          maxLength={RATING_COMMENT_MAX}
          aria-invalid={errors.comment ? true : undefined}
          aria-describedby={describedBy(`${id}-comment`, { helper: true, error: errors.comment })}
          {...register('comment')}
        />
      </Field>
      <p className="text-caption text-on-surface-variant">
        {t('visibleNote', { name: rateeName })}
      </p>
      <div className="flex flex-col-reverse gap-sm border-t border-outline pt-lg sm:flex-row sm:justify-end">
        {extraAction}
        <Button type="submit" disabled={pending} aria-busy={pending}>
          {pending ? t('working') : edit ? t('save') : t('submit')}
        </Button>
      </div>
    </form>
  );
}
