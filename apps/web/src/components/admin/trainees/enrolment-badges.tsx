'use client';

import { EnrolmentStatus, type EnrolmentView, formatDate } from '@up-skills-hub/shared';
import { Award, MapPin } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { setBadgeAction, setStageAction } from '@/app/admin/trainees/actions';
import { kigaliToday } from '@/components/admin/registrations/registration-format';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';

const STATUS_TONES = { ACTIVE: 'info', COMPLETED: 'success', WITHDRAWN: 'neutral' } as const;

/**
 * Ad2 "Programs and badges": each program the person is enrolled in. Marking
 * one completed (with its date) is the course-completed badge (FR-ADM-01).
 */
export function EnrolmentBadges({
  traineeId,
  fullName,
  enrolments,
  stages = [],
}: {
  traineeId: string;
  fullName: string;
  enrolments: EnrolmentView[];
  /** Internship step names, in order (site content); stage n is stages[n - 1]. */
  stages?: string[];
}) {
  const t = useTranslations('AdminTrainees');
  const common = useTranslations('Common');
  const [awarding, setAwarding] = useState<EnrolmentView | null>(null);
  const [date, setDate] = useState(kigaliToday());
  const [error, setError] = useState<string | null>(null);
  const [dateError, setDateError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const name = (enrolment: EnrolmentView) => enrolment.optionLabel ?? enrolment.programName;

  const save = (enrolment: EnrolmentView, completedOn: string | null) =>
    startTransition(async () => {
      setError(null);
      setDateError(null);
      const result = await setBadgeAction(traineeId, enrolment.id, completedOn);
      if (result.ok) setAwarding(null);
      else if (result.fieldErrors?.completedOn) setDateError(result.fieldErrors.completedOn);
      else if (awarding) setDateError(result.message);
      else setError(result.message);
    });

  if (!enrolments.length) {
    return <p className="text-body-sm text-on-surface-variant">{t('detail.noEnrolments')}</p>;
  }

  return (
    <div className="flex flex-col gap-md">
      {error ? <Alert tone="error">{error}</Alert> : null}
      <ul className="flex flex-col divide-y divide-outline rounded-lg border border-outline">
        {enrolments.map((enrolment) => {
          const completed = enrolment.status === EnrolmentStatus.COMPLETED;
          return (
            <li
              key={enrolment.id}
              className="flex flex-col gap-sm p-md sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-start gap-md">
                <span
                  className={
                    completed
                      ? 'inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-success-container text-success'
                      : 'inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-alt text-on-surface-variant'
                  }
                  aria-hidden
                >
                  <Award className="size-5" strokeWidth={1.75} />
                </span>
                <div className="flex min-w-0 flex-col gap-xs">
                  <span className="text-label text-on-surface">{name(enrolment)}</span>
                  <span className="flex flex-wrap items-center gap-sm text-caption text-on-surface-variant">
                    <Badge tone={STATUS_TONES[enrolment.status]}>
                      {t(`detail.enrolmentStatus.${enrolment.status}`)}
                    </Badge>
                    {enrolment.mode ? (
                      <span className="inline-flex items-center gap-xs">
                        <MapPin className="size-3.5" strokeWidth={1.75} aria-hidden />
                        {t(`detail.mode.${enrolment.mode}`)}
                      </span>
                    ) : null}
                    {enrolment.internshipTrack ? (
                      <span>
                        {`${common(`internshipTracks.${enrolment.internshipTrack}`)} (${enrolment.internshipTrack})`}
                      </span>
                    ) : null}
                    {completed && enrolment.completedOn ? (
                      <span>
                        {t('detail.completedOn', { date: formatDate(enrolment.completedOn) })}
                      </span>
                    ) : null}
                  </span>
                  {enrolment.internship && stages.length ? (
                    <StageSelect
                      traineeId={traineeId}
                      enrolment={enrolment}
                      stages={stages}
                      disabled={enrolment.status === EnrolmentStatus.WITHDRAWN}
                    />
                  ) : null}
                </div>
              </div>
              {enrolment.status === EnrolmentStatus.ACTIVE ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="compact"
                  className="self-start sm:self-center"
                  onClick={() => {
                    setDate(kigaliToday());
                    setDateError(null);
                    setAwarding(enrolment);
                  }}
                >
                  <Award className="size-4" strokeWidth={1.75} aria-hidden />
                  {t('detail.markCompleted')}
                </Button>
              ) : completed ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="compact"
                  className="self-start sm:self-center"
                  disabled={pending}
                  onClick={() => save(enrolment, null)}
                >
                  {t('detail.removeBadge')}
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>

      <Dialog
        open={awarding !== null}
        onClose={() => setAwarding(null)}
        title={awarding ? t('detail.badgeDialog.title', { program: name(awarding) }) : ''}
        closeLabel={t('close')}
        footer={
          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => setAwarding(null)}>
              {t('detail.badgeDialog.cancel')}
            </Button>
            <Button
              type="button"
              disabled={pending || !date}
              onClick={() => awarding && save(awarding, date)}
            >
              {pending ? t('detail.badgeDialog.saving') : t('detail.badgeDialog.save')}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-lg">
          <p className="text-body-md text-on-surface">
            {t('detail.badgeDialog.text', { name: fullName })}
          </p>
          <Field
            id="badge-date"
            label={t('detail.badgeDialog.date')}
            error={dateError ?? undefined}
            required
          >
            <Input
              id="badge-date"
              type="date"
              value={date}
              max={kigaliToday()}
              onChange={(event) => setDate(event.target.value)}
              aria-invalid={dateError ? true : undefined}
              aria-describedby={dateError ? 'badge-date-error' : undefined}
            />
          </Field>
        </div>
      </Dialog>
    </div>
  );
}

/** AD4: where the intern is in the internship journey; saved as soon as it changes. */
function StageSelect({
  traineeId,
  enrolment,
  stages,
  disabled,
}: {
  traineeId: string;
  enrolment: EnrolmentView;
  stages: string[];
  disabled: boolean;
}) {
  const t = useTranslations('AdminTrainees.detail.stage');
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const id = `stage-${enrolment.id}`;
  // A stage beyond the current list of steps (the steps were shortened) still shows.
  const count = Math.max(stages.length, enrolment.stage ?? 0);

  return (
    <div className="mt-sm flex flex-col gap-xs">
      <label htmlFor={id} className="text-caption text-on-surface-variant">
        {t('label')}
      </label>
      <Select
        id={id}
        className="sm:w-72"
        value={enrolment.stage === null ? '' : String(enrolment.stage)}
        disabled={disabled || pending}
        aria-describedby={message ? `${id}-message` : undefined}
        onChange={(event) => {
          const stage = event.target.value ? Number(event.target.value) : null;
          setMessage(null);
          startTransition(async () => {
            const result = await setStageAction(traineeId, enrolment.id, stage);
            setMessage(
              result.ok
                ? { tone: 'success', text: t('saved') }
                : { tone: 'error', text: result.message },
            );
          });
        }}
      >
        <option value="">{t('notSet')}</option>
        {Array.from({ length: count }, (_, index) => (
          <option key={index + 1} value={index + 1}>
            {t('option', { number: index + 1, name: stages[index] ?? t('unnamed') })}
          </option>
        ))}
      </Select>
      {message ? (
        <p
          id={`${id}-message`}
          role={message.tone === 'success' ? 'status' : 'alert'}
          className={
            message.tone === 'success' ? 'text-caption text-success' : 'text-caption text-error'
          }
        >
          {message.text}
        </p>
      ) : null}
    </div>
  );
}
