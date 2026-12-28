'use client';

import {
  ADMIN_NAME_MAX,
  type Trainer,
  type TrainerSubjectView,
  trainerSubjectKey,
} from '@up-skills-hub/shared';
import { UserPlus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { inviteTrainerAction, updateTrainerAction } from '@/app/admin/settings/actions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog } from '@/components/ui/dialog';
import { Field, FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

/** "Frontend Development (FD)", "English & French A1–A2 · EN", or the area's name. */
export function useSubjectLabel() {
  const tracks = useTranslations('Common.internshipTracks');
  const t = useTranslations('AdminTrainers');
  return (subject: TrainerSubjectView) =>
    subject.track
      ? t('areaName', { area: tracks(subject.track) })
      : subject.levelCode
        ? `${subject.programName} · ${subject.levelCode}`
        : subject.code
          ? `${subject.programName} (${subject.code})`
          : (subject.programName ?? '');
}

/**
 * AD11 Invite trainer / Edit trainer (SRD 5.2, FR-ADM-14): name, email (on
 * invite) and the programs they teach and internship areas they mentor. The
 * API emails a temporary password and gives them the Unassigned people in
 * those programs; the toast says how many.
 */
export function TrainerForm({
  subjects,
  trainer,
  open,
  onClose,
}: {
  subjects: TrainerSubjectView[];
  /** Editing this trainer; inviting a new one when absent. */
  trainer?: Trainer;
  open: boolean;
  onClose: () => void;
}) {
  const t = useTranslations('AdminTrainers.form');
  const label = useSubjectLabel();
  const toast = useToast();
  const [name, setName] = useState(trainer?.name ?? '');
  const [email, setEmail] = useState('');
  const [chosen, setChosen] = useState<Set<string>>(
    new Set((trainer?.subjects ?? []).map(trainerSubjectKey)),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const programs = subjects.filter((subject) => !subject.track);
  const areas = subjects.filter((subject) => subject.track);
  const prefix = trainer ? `edit-trainer-${trainer.id}` : 'invite-trainer';

  const toggle = (key: string, on: boolean) =>
    setChosen((current) => {
      const next = new Set(current);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });

  const close = () => {
    setErrors({});
    setFailure(null);
    if (!trainer) {
      setName('');
      setEmail('');
      setChosen(new Set());
    }
    onClose();
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const picked = subjects
      .filter((subject) => chosen.has(trainerSubjectKey(subject)))
      .map(({ programId, levelCode, track }) => ({ programId, levelCode, track }));
    const local: Record<string, string> = {};
    if (name.trim().length < 2) local.name = t('nameRequired');
    if (!trainer && !email.trim()) local.email = t('emailRequired');
    if (!picked.length) local.subjects = t('subjectsRequired');
    setErrors(local);
    setFailure(null);
    if (Object.keys(local).length) return;
    startTransition(async () => {
      const result = trainer
        ? await updateTrainerAction(trainer.id, { name, subjects: picked })
        : await inviteTrainerAction({ name, email, subjects: picked });
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        setFailure(result.message);
        return;
      }
      const { assigned } = result.data;
      toast(
        trainer
          ? t('saved', { name: name.trim(), count: assigned })
          : t('sent', { email: email.trim(), count: assigned }),
      );
      close();
    });
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title={trainer ? t('editTitle') : t('inviteTitle')}
      closeLabel={t('close')}
      variant="side"
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-lg">
        <p className="text-body-sm text-on-surface-variant">
          {trainer ? t('editIntro') : t('inviteIntro')}
        </p>
        {failure ? <Alert tone="error">{failure}</Alert> : null}
        <Field id={`${prefix}-name`} label={t('name')} error={errors.name} required>
          <Input
            id={`${prefix}-name`}
            autoComplete="off"
            maxLength={ADMIN_NAME_MAX}
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-required
            aria-invalid={errors.name ? true : undefined}
          />
        </Field>
        {trainer ? (
          <p className="text-body-sm text-on-surface">
            {t('emailFixed', { email: trainer.email })}
          </p>
        ) : (
          <Field id={`${prefix}-email`} label={t('email')} error={errors.email} required>
            <Input
              id={`${prefix}-email`}
              type="email"
              inputMode="email"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-required
              aria-invalid={errors.email ? true : undefined}
            />
          </Field>
        )}
        <fieldset
          className="flex flex-col gap-xs"
          aria-describedby={errors.subjects ? `${prefix}-subjects-error` : undefined}
        >
          <legend className="mb-xs text-label text-on-surface">
            {t('programs')} <span className="text-error">*</span>
          </legend>
          <p className="text-caption text-on-surface-variant">{t('programsHelp')}</p>
          <div className="grid max-h-72 gap-x-md overflow-y-auto rounded-md border border-outline p-sm sm:grid-cols-2">
            {programs.map((subject) => {
              const key = trainerSubjectKey(subject);
              return (
                <Checkbox
                  key={key}
                  id={`${prefix}-${key}`}
                  label={label(subject)}
                  checked={chosen.has(key)}
                  onChange={(event) => toggle(key, event.target.checked)}
                />
              );
            })}
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-xs">
          <legend className="mb-xs text-label text-on-surface">{t('areas')}</legend>
          <p className="text-caption text-on-surface-variant">{t('areasHelp')}</p>
          {areas.map((subject) => {
            const key = trainerSubjectKey(subject);
            return (
              <Checkbox
                key={key}
                id={`${prefix}-${key}`}
                label={label(subject)}
                checked={chosen.has(key)}
                onChange={(event) => toggle(key, event.target.checked)}
              />
            );
          })}
        </fieldset>
        <FieldError id={`${prefix}-subjects-error`} message={errors.subjects} />
        {trainer ? null : (
          <p className="rounded-md bg-surface-alt p-md text-body-sm text-on-surface-variant">
            {t('access')}
          </p>
        )}
        <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" onClick={close}>
            {t('cancel')}
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? t('saving') : trainer ? t('save') : t('submit')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/** The "Invite trainer" button with its dialog. */
export function InviteTrainer({ subjects }: { subjects: TrainerSubjectView[] }) {
  const t = useTranslations('AdminTrainers');
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant="secondary" onClick={() => setOpen(true)}>
        <UserPlus className="size-5" strokeWidth={1.75} aria-hidden />
        {t('invite')}
      </Button>
      {open ? <TrainerForm subjects={subjects} open onClose={() => setOpen(false)} /> : null}
    </>
  );
}
