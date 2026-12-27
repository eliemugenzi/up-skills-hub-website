'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  type EmployerTask,
  formatRwf,
  type PostingInfo,
  type Skill,
  TASK_DESCRIPTION_MAX,
  TASK_TITLE_MAX,
  TaskDeadlineKind,
  type TaskAttachment,
  type TaskFormInput,
  taskFormSchema,
} from '@up-skills-hub/shared';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { saveTaskAction } from '@/app/(public)/jobs/new/actions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { describedBy, Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { AttachmentsField } from './attachments-field';
import { CostSummary } from './cost-summary';
import { SkillsPicker } from './skills-picker';

type Mode = 'pay' | 'draft';

/** Digits only, so "300,000" and "300 000" read as 300000; empty stays empty. */
function toWholeNumber(value: unknown) {
  if (typeof value === 'number') return value;
  const digits = String(value ?? '').replace(/[\s,]/g, '');
  return digits === '' ? undefined : Number(digits);
}

function defaultsFrom(task: EmployerTask | null): TaskFormInput {
  return {
    title: task?.title ?? '',
    description: task?.description ?? '',
    skillIds: task?.skills.map((skill) => skill.id) ?? [],
    budgetRwf: task?.budgetRwf ?? ('' as unknown as number),
    deadlineKind: task?.deadlineOn ? TaskDeadlineKind.DATE : TaskDeadlineKind.DAYS,
    deadlineDays: task?.deadlineDays ?? (task?.deadlineOn ? null : 14),
    deadlineDate: task?.deadlineOn ?? null,
    keepAttachments: [],
  };
}

/**
 * M5 Post a job, step 1 (FR-PST-01, FR-PST-02): title, description, 1–5
 * skills, budget, deadline and up to 3 attachments, with the fee worked out
 * live beside it. "Continue to payment" saves and opens step 2; "Save as
 * draft" saves and stays, so the employer can pay later. The API checks
 * every rule again, including the minimum budget from the admin settings.
 */
export function TaskForm({
  info,
  skills,
  task,
}: {
  info: PostingInfo;
  skills: Skill[];
  /** The task being edited (still waiting for payment), or null for a new one. */
  task: EmployerTask | null;
}) {
  const t = useTranslations('PostJob.form');
  const router = useRouter();
  const [pending, startSaving] = useTransition();
  const [mode, setMode] = useState<Mode>('pay');
  const [kept, setKept] = useState<TaskAttachment[]>(task?.attachments ?? []);
  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState<string>();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<TaskFormInput>({
    resolver: zodResolver(taskFormSchema) as never,
    defaultValues: defaultsFrom(task),
  });
  const minBudget = info.fees.minimumBudgetRwf;
  const budget = toWholeNumber(useWatch({ control, name: 'budgetRwf' }));
  const deadlineKind = useWatch({ control, name: 'deadlineKind' });
  const descriptionLength = useWatch({ control, name: 'description' })?.length ?? 0;

  const submit = (values: TaskFormInput) => {
    const budgetRwf = toWholeNumber(values.budgetRwf) ?? 0;
    if (budgetRwf < minBudget) {
      setError('budgetRwf', { message: t('budgetTooLow', { min: formatRwf(minBudget) }) });
      return;
    }
    setFormError(null);
    const input: TaskFormInput = {
      ...values,
      budgetRwf,
      deadlineDays: values.deadlineKind === TaskDeadlineKind.DAYS ? values.deadlineDays : null,
      deadlineDate: values.deadlineKind === TaskDeadlineKind.DATE ? values.deadlineDate : null,
      keepAttachments: kept.map((file) => file.url),
    };
    const form = new FormData();
    for (const file of files) form.append('attachments', file);
    startSaving(async () => {
      const result = await saveTaskAction(task?.id ?? null, input, form);
      if (!result.ok) {
        setFormError(result.message);
        for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
          if (field === 'attachments') setFileError(message);
          else setError(field as keyof TaskFormInput, { message });
        }
        return;
      }
      const id = result.data.task.id;
      router.push(mode === 'pay' ? `/jobs/new/${id}/pay` : `/jobs/new/${id}?saved=1`);
      router.refresh();
    });
  };

  const ids = {
    title: 'task-title',
    description: 'task-description',
    budget: 'task-budget',
    days: 'task-deadline-days',
    date: 'task-deadline-date',
  };

  const actions = (
    <div className="flex flex-col gap-sm">
      <Button
        type="submit"
        form="task-form"
        fullWidth
        disabled={pending}
        onClick={() => setMode('pay')}
      >
        {pending && mode === 'pay' ? t('saving') : t('continue')}
      </Button>
      <Button
        type="submit"
        form="task-form"
        variant="ghost"
        fullWidth
        disabled={pending}
        onClick={() => setMode('draft')}
      >
        {pending && mode === 'draft' ? t('saving') : t('saveDraft')}
      </Button>
    </div>
  );

  return (
    <div className="grid gap-xl lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-start">
      <Card as="article" aria-labelledby="task-form-title">
        <form
          id="task-form"
          noValidate
          onSubmit={handleSubmit(submit, () => setFormError(t('errorSummary')))}
          className="flex flex-col gap-xl"
        >
          <header className="flex flex-col gap-xs border-b border-outline pb-lg">
            <h2 id="task-form-title" className="text-h3 text-on-surface">
              {t('title')}
            </h2>
            <p className="text-body-sm text-on-surface-variant">
              {t.rich('postingAs', {
                name: info.employer.name,
                b: (chunks) => <strong className="text-on-surface">{chunks}</strong>,
              })}
            </p>
          </header>

          {formError ? <Alert tone="error">{formError}</Alert> : null}

          <Field id={ids.title} label={t('taskTitle')} required error={errors.title?.message}>
            <Input
              id={ids.title}
              maxLength={TASK_TITLE_MAX}
              placeholder={t('taskTitlePlaceholder')}
              aria-invalid={errors.title ? true : undefined}
              aria-describedby={describedBy(ids.title, { error: errors.title })}
              {...register('title')}
            />
          </Field>

          <Field
            id={ids.description}
            label={t('description')}
            required
            helper={t('descriptionHelper')}
            error={errors.description?.message}
          >
            <Textarea
              id={ids.description}
              rows={8}
              maxLength={TASK_DESCRIPTION_MAX}
              aria-invalid={errors.description ? true : undefined}
              aria-describedby={describedBy(ids.description, {
                helper: true,
                error: errors.description,
              })}
              {...register('description')}
            />
            <span className="self-end text-caption text-on-surface-variant tabular-nums">
              {t('descriptionCount', {
                count: descriptionLength.toLocaleString('en'),
                max: TASK_DESCRIPTION_MAX.toLocaleString('en'),
              })}
            </span>
          </Field>

          <Controller
            control={control}
            name="skillIds"
            render={({ field, fieldState }) => (
              <SkillsPicker
                options={skills}
                value={field.value ?? []}
                onChange={field.onChange}
                error={fieldState.error?.message}
              />
            )}
          />

          <div className="grid gap-lg sm:grid-cols-2">
            <Field
              id={ids.budget}
              label={t('budget')}
              required
              helper={t('budgetHelper', { min: formatRwf(minBudget) })}
              error={errors.budgetRwf?.message}
            >
              <Input
                id={ids.budget}
                inputMode="numeric"
                autoComplete="off"
                suffix="RWF"
                aria-invalid={errors.budgetRwf ? true : undefined}
                aria-describedby={describedBy(ids.budget, {
                  helper: true,
                  error: errors.budgetRwf,
                })}
                {...register('budgetRwf', { setValueAs: toWholeNumber })}
              />
            </Field>

            <div className="flex flex-col gap-sm">
              <div className="flex items-center justify-between gap-md">
                <label
                  htmlFor={deadlineKind === TaskDeadlineKind.DAYS ? ids.days : ids.date}
                  className="text-label text-on-surface"
                >
                  {t('deadline')}{' '}
                  <span className="text-error" aria-hidden>
                    *
                  </span>
                </label>
                <Controller
                  control={control}
                  name="deadlineKind"
                  render={({ field }) => (
                    <SegmentedControl
                      label={t('deadlineKind')}
                      options={[
                        { value: TaskDeadlineKind.DAYS, label: t('days') },
                        { value: TaskDeadlineKind.DATE, label: t('date') },
                      ]}
                      value={field.value}
                      onChange={field.onChange}
                    />
                  )}
                />
              </div>
              {deadlineKind === TaskDeadlineKind.DAYS ? (
                <>
                  <Input
                    id={ids.days}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={365}
                    suffix={t('daysSuffix')}
                    aria-invalid={errors.deadlineDays ? true : undefined}
                    aria-describedby={describedBy(ids.days, {
                      helper: true,
                      error: errors.deadlineDays,
                    })}
                    {...register('deadlineDays', { setValueAs: toWholeNumber })}
                  />
                  <p id={`${ids.days}-helper`} className="text-caption text-on-surface-variant">
                    {t('daysHelper')}
                  </p>
                  {errors.deadlineDays ? (
                    <p id={`${ids.days}-error`} className="text-caption text-error">
                      {errors.deadlineDays.message}
                    </p>
                  ) : null}
                </>
              ) : (
                <>
                  <Input
                    id={ids.date}
                    type="date"
                    aria-invalid={errors.deadlineDate ? true : undefined}
                    aria-describedby={describedBy(ids.date, {
                      helper: true,
                      error: errors.deadlineDate,
                    })}
                    {...register('deadlineDate', { setValueAs: (v) => (v ? String(v) : null) })}
                  />
                  <p id={`${ids.date}-helper`} className="text-caption text-on-surface-variant">
                    {t('dateHelper')}
                  </p>
                  {errors.deadlineDate ? (
                    <p id={`${ids.date}-error`} className="text-caption text-error">
                      {errors.deadlineDate.message}
                    </p>
                  ) : null}
                </>
              )}
            </div>
          </div>

          <AttachmentsField
            id="task-attachments"
            kept={kept}
            files={files}
            onKeptChange={setKept}
            onFilesChange={setFiles}
            error={fileError}
            onError={setFileError}
          />
        </form>
      </Card>

      <CostSummary budget={budget} fees={info.fees} actions={actions} />
    </div>
  );
}
