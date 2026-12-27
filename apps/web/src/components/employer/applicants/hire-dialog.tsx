'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { type HireApplicantInput, hireApplicantSchema } from '@up-skills-hub/shared';
import { Info } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { hireApplicantAction } from '@/app/employer/jobs/[id]/applicants/actions';
import { toOptionalWholeNumber } from '@/components/jobs/apply-drawer';
import { Alert } from '@/components/ui/alert';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { describedBy, Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

export type HireTarget = {
  applicationId: string;
  name: string;
  photoUrl: string | null;
  proposedPriceRwf: number | null;
  deliveryDays: number | null;
};

/**
 * E3 hire dialog (FR-HIR-01): the agreed budget (the trainee's price, or the
 * posted budget) and delivery days, which set the due date. Confirming tells
 * the other applicants the task is filled.
 */
export function HireDialog({
  target,
  taskTitle,
  budgetRwf,
  otherApplicants,
  onClose,
}: {
  target: HireTarget | null;
  taskTitle: string;
  budgetRwf: number;
  otherApplicants: number;
  onClose: () => void;
}) {
  const t = useTranslations('Applicants.hire');
  const tCommon = useTranslations('Common');
  const toast = useToast();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const formId = useId();
  const ids = { budget: `${formId}-budget`, days: `${formId}-days` };

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<HireApplicantInput>({
    resolver: zodResolver(hireApplicantSchema) as never,
    values: {
      agreedBudgetRwf: target?.proposedPriceRwf ?? budgetRwf,
      deliveryDays: target?.deliveryDays ?? (undefined as unknown as number),
    },
  });

  const close = () => {
    if (pending) return;
    setFormError(null);
    onClose();
  };

  const submit = handleSubmit((values) => {
    if (!target) return;
    setFormError(null);
    startTransition(async () => {
      const result = await hireApplicantAction(target.applicationId, values);
      if (!result.ok) {
        setFormError(result.message);
        for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
          if (field in values) setError(field as keyof HireApplicantInput, { message });
        }
        return;
      }
      onClose();
      toast(t('done', { name: target.name }));
      router.refresh();
    });
  });

  return (
    <Dialog
      open={target !== null}
      onClose={close}
      title={
        target ? (
          <span className="flex items-center gap-md">
            <Avatar name={target.name} src={target.photoUrl} size="sm" unoptimized />
            <span>{t('title', { name: target.name, title: taskTitle })}</span>
          </span>
        ) : (
          ''
        )
      }
      closeLabel={tCommon('close')}
      footer={
        <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={close} disabled={pending}>
            {t('cancel')}
          </Button>
          <Button type="submit" form={formId} disabled={pending} aria-busy={pending}>
            {pending ? t('working') : t('confirm')}
          </Button>
        </div>
      }
    >
      {target ? (
        <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-lg">
          {formError ? <Alert tone="error">{formError}</Alert> : null}
          <div className="grid grid-cols-[minmax(0,1fr)] gap-lg sm:grid-cols-2">
            <Field
              id={ids.budget}
              label={t('budget')}
              required
              helper={t('budgetHelper', { name: target.name })}
              error={errors.agreedBudgetRwf?.message}
            >
              <Input
                id={ids.budget}
                inputMode="numeric"
                autoComplete="off"
                suffix="RWF"
                aria-invalid={errors.agreedBudgetRwf ? true : undefined}
                aria-describedby={describedBy(ids.budget, {
                  helper: true,
                  error: errors.agreedBudgetRwf,
                })}
                {...register('agreedBudgetRwf', { setValueAs: toOptionalWholeNumber })}
              />
            </Field>
            <Field
              id={ids.days}
              label={t('days')}
              required
              helper={t('daysHelper')}
              error={errors.deliveryDays?.message}
            >
              <Input
                id={ids.days}
                type="number"
                inputMode="numeric"
                min={1}
                max={365}
                suffix={t('daysSuffix')}
                aria-invalid={errors.deliveryDays ? true : undefined}
                aria-describedby={describedBy(ids.days, {
                  helper: true,
                  error: errors.deliveryDays,
                })}
                {...register('deliveryDays', { setValueAs: toOptionalWholeNumber })}
              />
            </Field>
          </div>
          <p className="flex gap-sm rounded-md border border-outline bg-surface-alt p-md text-body-sm text-on-surface">
            <Info className="mt-xs size-4 shrink-0 text-primary" strokeWidth={1.75} aria-hidden />
            {t('note', { count: otherApplicants, name: target.name })}
          </p>
        </form>
      ) : null}
    </Dialog>
  );
}
