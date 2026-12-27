'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  type CompleteTaskInput,
  completeTaskSchema,
  DIRECT_PAYMENT_METHODS,
  kigaliToday,
} from '@up-skills-hub/shared';
import { ArrowRight } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { completeTaskAction } from '@/app/employer/jobs/[id]/complete/actions';
import { toOptionalWholeNumber } from '@/components/jobs/apply-drawer';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox, RadioCard } from '@/components/ui/checkbox';
import { describedBy, Field, FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

/**
 * E5 step 1 (FR-HIR-04): confirm the work was delivered and record the
 * budget paid directly to the trainee. The task becomes Completed and the
 * trainee is asked to confirm the payment.
 */
export function CompleteForm({
  taskId,
  traineeName,
  firstName,
  agreedBudgetRwf,
  markedDone,
}: {
  taskId: string;
  traineeName: string;
  firstName: string;
  agreedBudgetRwf: number;
  markedDone: boolean;
}) {
  const t = useTranslations('Completion');
  const toast = useToast();
  const router = useRouter();
  const id = useId();
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CompleteTaskInput>({
    resolver: zodResolver(completeTaskSchema) as never,
    defaultValues: {
      delivered: false as unknown as true,
      amountRwf: agreedBudgetRwf,
      method: undefined,
      paidOn: kigaliToday(),
      reference: '',
    },
  });

  const submit = handleSubmit((values) => {
    setFormError(null);
    startTransition(async () => {
      const result = await completeTaskAction(taskId, values);
      if (!result.ok) {
        setFormError(result.message);
        for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
          if (field in values) setError(field as keyof CompleteTaskInput, { message });
        }
        return;
      }
      toast(t('form.done', { name: firstName }));
      router.refresh();
    });
  });

  return (
    <Card className="p-lg sm:p-xl">
      <form noValidate onSubmit={submit} className="flex flex-col gap-lg">
        {formError ? <Alert tone="error">{formError}</Alert> : null}
        {!markedDone ? <Alert>{t('form.earlyNote', { name: firstName })}</Alert> : null}
        <div className="flex flex-col gap-xs">
          <Checkbox
            id={`${id}-delivered`}
            label={t('form.delivered', { name: firstName })}
            aria-invalid={errors.delivered ? true : undefined}
            aria-describedby={errors.delivered ? `${id}-delivered-error` : undefined}
            {...register('delivered')}
          />
          <FieldError id={`${id}-delivered`} message={errors.delivered?.message} />
        </div>
        <Field
          id={`${id}-amount`}
          label={t('form.amount', { name: firstName })}
          required
          error={errors.amountRwf?.message}
        >
          <Input
            id={`${id}-amount`}
            inputMode="numeric"
            autoComplete="off"
            suffix="RWF"
            aria-invalid={errors.amountRwf ? true : undefined}
            aria-describedby={describedBy(`${id}-amount`, { error: errors.amountRwf })}
            {...register('amountRwf', { setValueAs: toOptionalWholeNumber })}
          />
        </Field>
        <fieldset
          className="flex flex-col gap-sm"
          aria-describedby={errors.method ? `${id}-method-error` : undefined}
        >
          <legend className="mb-sm text-label text-on-surface">
            {t('form.method')}
            <span className="text-error" aria-hidden>
              {' '}
              *
            </span>
          </legend>
          <div className="grid grid-cols-2 gap-sm lg:grid-cols-4">
            {DIRECT_PAYMENT_METHODS.map((method) => (
              <RadioCard
                key={method}
                id={`${id}-${method}`}
                value={method}
                label={t(`methods.${method}`)}
                className="items-center p-md"
                {...register('method')}
              />
            ))}
          </div>
          <FieldError id={`${id}-method`} message={errors.method?.message} />
        </fieldset>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-lg sm:grid-cols-2">
          <Field id={`${id}-paid`} label={t('form.paidOn')} required error={errors.paidOn?.message}>
            <Input
              id={`${id}-paid`}
              type="date"
              max={kigaliToday()}
              aria-invalid={errors.paidOn ? true : undefined}
              aria-describedby={describedBy(`${id}-paid`, { error: errors.paidOn })}
              {...register('paidOn')}
            />
          </Field>
          <Field
            id={`${id}-reference`}
            label={t('form.reference')}
            optionalLabel={t('form.optional')}
            error={errors.reference?.message}
          >
            <Input
              id={`${id}-reference`}
              autoComplete="off"
              maxLength={60}
              placeholder={t('form.referencePlaceholder')}
              aria-invalid={errors.reference ? true : undefined}
              aria-describedby={describedBy(`${id}-reference`, { error: errors.reference })}
              {...register('reference')}
            />
          </Field>
        </div>
        <Alert>{t('form.note', { name: traineeName })}</Alert>
        <div className="flex justify-end border-t border-outline pt-lg">
          <Button type="submit" disabled={pending} aria-busy={pending}>
            {pending ? t('form.working') : t('form.submit')}
            <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
          </Button>
        </div>
      </form>
    </Card>
  );
}
