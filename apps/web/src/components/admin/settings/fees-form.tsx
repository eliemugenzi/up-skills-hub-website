'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  formatRwf,
  MarketplaceFeeField,
  type MarketplaceFees,
  marketplaceFeesSchema,
  postingFee,
} from '@up-skills-hub/shared';
import { Calculator } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { type FieldPath, useForm, useWatch } from 'react-hook-form';
import { saveFeesAction } from '@/app/admin/settings/actions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { describedBy, Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { feeValue } from './fee-value';

const EXAMPLE_BUDGET_RWF = 300_000;

const FIELDS: { name: keyof MarketplaceFees; field: MarketplaceFeeField }[] = [
  { name: 'feePercent', field: MarketplaceFeeField.FEE_PERCENT },
  { name: 'minimumFeeRwf', field: MarketplaceFeeField.MINIMUM_FEE },
  { name: 'minimumBudgetRwf', field: MarketplaceFeeField.MINIMUM_BUDGET },
  { name: 'trainingFeeDueDay', field: MarketplaceFeeField.TRAINING_FEE_DUE_DAY },
];

/**
 * AD11 Fees → Task posting (FR-ADM-05, FR-PST-02): the posting fee rules,
 * with a live example. Saving asks for confirmation and lists each change,
 * because new tasks are charged with these values at once.
 */
export function FeesForm({ fees }: { fees: MarketplaceFees }) {
  const t = useTranslations('AdminSettings');
  const toast = useToast();
  const id = useId();
  const [saved, setSaved] = useState(fees);
  const [confirming, setConfirming] = useState<MarketplaceFees | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const form = useForm({
    resolver: zodResolver(marketplaceFeesSchema),
    defaultValues: fees,
  });
  const { errors } = form.formState;
  const formats = {
    percent: (value: number) => t('fees.percentValue', { value }),
    day: (value: number) => t('fees.dayValue', { value }),
  };

  const preview = marketplaceFeesSchema.safeParse(useWatch({ control: form.control }));
  const example = preview.success ? formatRwf(postingFee(EXAMPLE_BUDGET_RWF, preview.data)) : null;

  const changes = (next: MarketplaceFees) =>
    FIELDS.filter(({ name }) => next[name] !== saved[name]).map(({ name, field }) => ({
      field,
      from: feeValue(field, saved[name], formats),
      to: feeValue(field, next[name], formats),
    }));

  const onSubmit = form.handleSubmit((values) => {
    setServerError(null);
    if (changes(values).length === 0) {
      setServerError(t('fees.noChanges'));
      return;
    }
    setConfirming(values);
  });

  const save = () =>
    startTransition(async () => {
      if (!confirming) return;
      const values = confirming;
      const result = await saveFeesAction(values);
      setConfirming(null);
      if (result.ok) {
        setSaved(values);
        form.reset(values);
        toast(t('fees.saved'));
        return;
      }
      for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
        form.setError(field as FieldPath<MarketplaceFees>, { message });
      }
      if (!result.fieldErrors) setServerError(result.message);
    });

  const number = (name: keyof MarketplaceFees, label: string, props: object, helper?: string) => {
    const fieldId = `${id}-${name}`;
    const error = errors[name];
    return (
      <Field id={fieldId} label={label} helper={helper} error={error?.message} required>
        <Input
          id={fieldId}
          type="number"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(fieldId, { helper, error })}
          {...props}
          {...form.register(name)}
        />
      </Field>
    );
  };

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-lg">
      {serverError ? <Alert tone="error">{serverError}</Alert> : null}
      <div className="grid gap-lg sm:grid-cols-3">
        {number(
          'feePercent',
          t('fees.feePercentLabel'),
          { inputMode: 'decimal', step: '0.1', min: 0, max: 20, suffix: '%' },
          t('fees.feePercentHelp'),
        )}
        {number('minimumFeeRwf', t('fees.minimumFeeLabel'), {
          inputMode: 'numeric',
          step: '1',
          min: 0,
          suffix: 'RWF',
        })}
        {number('minimumBudgetRwf', t('fees.minimumBudgetLabel'), {
          inputMode: 'numeric',
          step: '1',
          min: 1000,
          suffix: 'RWF',
        })}
      </div>

      <p
        aria-live="polite"
        className="flex items-center gap-sm rounded-md border border-outline bg-surface-alt p-md text-body-sm text-on-surface"
      >
        <Calculator
          className="size-5 shrink-0 text-on-surface-variant"
          strokeWidth={1.75}
          aria-hidden
        />
        {example ? t('fees.preview', { budget: formatRwf(EXAMPLE_BUDGET_RWF), fee: example }) : '—'}
      </p>

      <fieldset className="flex flex-col gap-md border-t border-outline pt-lg">
        <legend className="sr-only">{t('fees.trainingTitle')}</legend>
        <div className="flex flex-col gap-xs">
          <h3 className="text-label text-on-surface" aria-hidden>
            {t('fees.trainingTitle')}
          </h3>
          <p className="text-caption text-on-surface-variant">{t('fees.trainingIntro')}</p>
        </div>
        <div className="sm:max-w-80">
          {number(
            'trainingFeeDueDay',
            t('fees.dueDayLabel'),
            { inputMode: 'numeric', step: '1', min: 1, max: 28 },
            t('fees.dueDayHelp'),
          )}
        </div>
      </fieldset>

      <div className="flex flex-col gap-md sm:flex-row sm:items-center sm:justify-between">
        <p className="text-caption text-on-surface-variant">{t('fees.applyNote')}</p>
        <Button type="submit" className="self-start sm:self-auto">
          {t('fees.save')}
        </Button>
      </div>

      <Dialog
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        title={t('fees.confirmTitle')}
        closeLabel={t('close')}
        footer={
          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => setConfirming(null)}>
              {t('cancel')}
            </Button>
            <Button type="button" disabled={pending} onClick={save}>
              {pending ? t('working') : t('fees.confirm')}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-md">
          <p className="text-body-md text-on-surface">{t('fees.confirmText')}</p>
          <ul className="flex flex-col divide-y divide-outline rounded-md border border-outline bg-surface-alt">
            {(confirming ? changes(confirming) : []).map((change) => (
              <li
                key={change.field}
                className="flex flex-wrap items-center justify-between gap-sm p-md text-body-sm"
              >
                <span className="text-on-surface">{t(`fees.fields.${change.field}`)}</span>
                <span className="tabular-nums">
                  <del className="text-on-surface-variant">{change.from}</del>
                  <span aria-hidden> → </span>
                  <span className="sr-only"> to </span>
                  <span className="font-semibold text-primary">{change.to}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </Dialog>
    </form>
  );
}
