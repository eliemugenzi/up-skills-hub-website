'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  DISPUTE_NOTE_MAX,
  DISPUTE_OUTCOMES,
  type DisputeOutcome,
  resolveDisputeSchema,
} from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { resolveDisputeAction } from '@/app/admin/disputes/actions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox, RadioCard } from '@/components/ui/checkbox';
import { describedBy, Field, FieldError } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

/**
 * AD14 resolution (FR-HIR-07): an outcome, a note both people see, and
 * whether to hide the task's ratings. Withdrawn returns the task to where it
 * was; the other outcomes close it as completed.
 */
export function ResolveForm({
  disputeId,
  statusBefore,
}: {
  disputeId: string;
  /** Where Withdrawn returns the task, already in words. */
  statusBefore: string;
}) {
  const t = useTranslations('AdminDisputes.resolve');
  const toast = useToast();
  const formId = useId();
  const outcomeId = `${formId}-outcome`;
  const noteId = `${formId}-note`;
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm({
    resolver: zodResolver(resolveDisputeSchema),
    defaultValues: {
      outcome: undefined as unknown as DisputeOutcome,
      note: '',
      hideRatings: false,
    },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null);
    const result = await resolveDisputeAction(disputeId, values);
    if (result.ok) {
      toast(t('done'));
      return;
    }
    if (result.fieldErrors?.note) form.setError('note', { message: result.fieldErrors.note });
    else setServerError(result.message);
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-lg">
      {serverError ? <Alert tone="error">{serverError}</Alert> : null}
      <fieldset
        className="flex flex-col gap-sm"
        aria-describedby={errors.outcome ? `${outcomeId}-error` : undefined}
      >
        <legend className="mb-xs text-label text-on-surface">
          {t('outcome')}
          <span className="text-error" aria-hidden>
            {' '}
            *
          </span>
        </legend>
        {DISPUTE_OUTCOMES.map((outcome) => (
          <RadioCard
            key={outcome}
            id={`${outcomeId}-${outcome}`}
            value={outcome}
            label={t(`outcomes.${outcome}`)}
            description={t(`outcomeHelp.${outcome}`, { status: statusBefore })}
            {...form.register('outcome')}
          />
        ))}
        <FieldError id={`${outcomeId}-error`} message={errors.outcome?.message} />
      </fieldset>
      <Field
        id={noteId}
        label={t('note')}
        helper={t('noteHelp')}
        error={errors.note?.message}
        required
      >
        <Textarea
          id={noteId}
          rows={5}
          maxLength={DISPUTE_NOTE_MAX}
          aria-invalid={errors.note ? true : undefined}
          aria-describedby={describedBy(noteId, { helper: true, error: errors.note })}
          {...form.register('note')}
        />
      </Field>
      <Checkbox id={`${formId}-hide`} label={t('hideRatings')} {...form.register('hideRatings')} />
      <Button type="submit" fullWidth disabled={isSubmitting}>
        {isSubmitting ? t('working') : t('submit')}
      </Button>
    </form>
  );
}
