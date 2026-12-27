'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  APPLICATION_MESSAGE_MAX,
  type ApplicantCard,
  type ApplyForTaskInput,
  applyForTaskSchema,
  formatRwf,
} from '@up-skills-hub/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { applyAction } from '@/app/(public)/jobs/[id]/actions';
import { Alert } from '@/components/ui/alert';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { describedBy, Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';

/** Digits only, so "250,000" and "250 000" read as 250000; empty means "not given". */
export function toOptionalWholeNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isNaN(value) ? null : value;
  const digits = String(value ?? '').replace(/[\s,]/g, '');
  return digits === '' ? null : Number(digits);
}

/**
 * M4 "Apply for this task" drawer (FR-JOB-03): a cover message (30–1,000
 * characters), an optional price and delivery time, and a preview of the
 * card the employer will see. The API checks every rule again.
 */
export function ApplyDrawer({
  taskId,
  title,
  budgetRwf,
  card,
  label,
}: {
  taskId: string;
  title: string;
  budgetRwf: number;
  card: ApplicantCard | null;
  /** The button's text: "Apply for this task", or "Apply again" after withdrawing. */
  label?: string;
}) {
  const t = useTranslations('Jobs.apply');
  const tCommon = useTranslations('Common');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const formId = useId();
  const ids = { cover: `${formId}-cover`, price: `${formId}-price`, days: `${formId}-days` };

  const {
    register,
    handleSubmit,
    control,
    reset,
    setError,
    formState: { errors },
  } = useForm<ApplyForTaskInput>({
    resolver: zodResolver(applyForTaskSchema) as never,
    defaultValues: { coverMessage: '', proposedPriceRwf: null, deliveryDays: null },
  });
  const cover = useWatch({ control, name: 'coverMessage' }) ?? '';

  const close = () => {
    if (pending) return;
    setOpen(false);
    setFormError(null);
  };

  const submit = handleSubmit((values) => {
    setFormError(null);
    startTransition(async () => {
      const result = await applyAction(taskId, values);
      if (!result.ok) {
        setFormError(result.message);
        for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
          if (field in values) setError(field as keyof ApplyForTaskInput, { message });
        }
        return;
      }
      setOpen(false);
      reset();
      router.refresh();
    });
  });

  return (
    <>
      <Button type="button" fullWidth onClick={() => setOpen(true)}>
        {label ?? t('cta')}
      </Button>
      <Dialog
        open={open}
        onClose={close}
        variant="side"
        title={t('title')}
        closeLabel={tCommon('close')}
        footer={
          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={close} disabled={pending}>
              {t('cancel')}
            </Button>
            <Button type="submit" form={formId} disabled={pending} aria-busy={pending}>
              {pending ? t('submitting') : t('submit')}
            </Button>
          </div>
        }
      >
        <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-lg">
          <p className="text-body-sm text-on-surface-variant">
            {t('subtitle', { title, budget: formatRwf(budgetRwf) })}
          </p>
          {formError ? <Alert tone="error">{formError}</Alert> : null}

          <Field
            id={ids.cover}
            label={t('cover')}
            required
            helper={t('coverHelper')}
            error={errors.coverMessage?.message}
          >
            <Textarea
              id={ids.cover}
              rows={8}
              maxLength={APPLICATION_MESSAGE_MAX}
              aria-invalid={errors.coverMessage ? true : undefined}
              aria-describedby={describedBy(ids.cover, {
                helper: true,
                error: errors.coverMessage,
              })}
              {...register('coverMessage')}
            />
          </Field>
          <p
            className="-mt-md self-end text-caption text-on-surface-variant tabular-nums"
            aria-live="polite"
          >
            {t('counter', { count: cover.length, max: APPLICATION_MESSAGE_MAX })}
          </p>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-lg sm:grid-cols-2">
            <Field
              id={ids.price}
              label={t('price')}
              optionalLabel={t('optional')}
              helper={t('priceHelper')}
              error={errors.proposedPriceRwf?.message}
            >
              <Input
                id={ids.price}
                inputMode="numeric"
                autoComplete="off"
                suffix="RWF"
                placeholder={formatRwf(budgetRwf).replace(' RWF', '')}
                aria-invalid={errors.proposedPriceRwf ? true : undefined}
                aria-describedby={describedBy(ids.price, {
                  helper: true,
                  error: errors.proposedPriceRwf,
                })}
                {...register('proposedPriceRwf', { setValueAs: toOptionalWholeNumber })}
              />
            </Field>
            <Field
              id={ids.days}
              label={t('days')}
              optionalLabel={t('optional')}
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
                aria-describedby={describedBy(ids.days, { error: errors.deliveryDays })}
                {...register('deliveryDays', { setValueAs: toOptionalWholeNumber })}
              />
            </Field>
          </div>

          {card ? (
            <section
              aria-labelledby={`${formId}-card`}
              className="flex flex-col gap-md rounded-lg border border-outline bg-surface-alt p-lg"
            >
              <h3 id={`${formId}-card`} className="text-label text-on-surface">
                {t('cardTitle')}
              </h3>
              <div className="flex items-center gap-md">
                <Avatar name={card.fullName} src={card.photoUrl} unoptimized />
                <div className="min-w-0">
                  <p className="text-label text-on-surface">{card.fullName}</p>
                  {card.headline ? (
                    <p className="text-body-sm text-on-surface-variant">{card.headline}</p>
                  ) : null}
                </div>
              </div>
              {card.skills.length ? (
                <ul className="flex flex-wrap gap-xs">
                  {card.skills.map((skill) => (
                    <li key={skill.id}>
                      <Badge tone="skill">{skill.name}</Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-caption text-on-surface-variant">{t('noSkills')}</p>
              )}
              <Link
                href="/trainee/profile"
                className="self-start rounded-sm text-label text-primary hover:underline focus-ring"
              >
                {t('editProfile')}
              </Link>
            </section>
          ) : null}
          <p className="text-caption text-on-surface-variant">{t('withdrawNote')}</p>
        </form>
      </Dialog>
    </>
  );
}
