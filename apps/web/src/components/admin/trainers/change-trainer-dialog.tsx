'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { changeTrainerAction } from '@/app/admin/trainees/actions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { type AssignmentTarget, sortForTarget, type TrainerOption } from './trainer-format';

/** A program the change can be for, with the enrolments it moves. */
export type TrainerChangeGroup = {
  key: string;
  label: string;
  target: AssignmentTarget;
  enrolmentIds: string[];
  /** The trainer they all have now, if they share one. */
  currentTrainerId: string | null;
};

const UNASSIGNED = 'unassigned';

/**
 * FR-TRA-05: change the trainer of one person's program (AD2 profile) or of
 * several people in the same program (AD2 bulk assign). A reason is
 * required; the API keeps the history and emails everyone (FR-TRA-07).
 */
export function ChangeTrainerDialog({
  open,
  onClose,
  groups,
  trainers,
  people,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  groups: TrainerChangeGroup[];
  trainers: TrainerOption[];
  /** How many people the change is for (1 on a profile). */
  people: number;
  onDone: (message: string) => void;
}) {
  const t = useTranslations('AdminTrainers.change');
  const [groupKey, setGroupKey] = useState(groups[0]?.key ?? '');
  const group = groups.find((item) => item.key === groupKey) ?? groups[0] ?? null;
  const sorted = sortForTarget(trainers, group?.target ?? null);
  const firstOther = sorted.find((trainer) => trainer.id !== group?.currentTrainerId);
  const [trainerId, setTrainerId] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const chosen = trainerId || firstOther?.id || UNASSIGNED;
  const chosenName =
    chosen === UNASSIGNED ? null : (trainers.find((trainer) => trainer.id === chosen)?.name ?? '');

  const close = () => {
    setErrors({});
    setFailure(null);
    setReason('');
    setTrainerId('');
    onClose();
  };

  const save = () => {
    if (!group) return;
    if (!reason.trim()) {
      setErrors({ reason: t('reasonRequired') });
      return;
    }
    startTransition(async () => {
      const result = await changeTrainerAction({
        enrolmentIds: group.enrolmentIds,
        trainerId: chosen === UNASSIGNED ? null : chosen,
        reason: reason.trim(),
      });
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        setFailure(result.message);
        return;
      }
      onDone(
        chosenName
          ? t('done', { name: chosenName, count: people })
          : t('doneUnassigned', { count: people }),
      );
      close();
    });
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title={people > 1 ? t('bulkTitle') : t('title')}
      closeLabel={t('close')}
      footer={
        <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" onClick={close}>
            {t('cancel')}
          </Button>
          <Button type="button" disabled={pending || !group} onClick={save}>
            {pending ? t('saving') : people > 1 ? t('submitBulk', { count: people }) : t('submit')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-lg">
        {failure ? <Alert tone="error">{failure}</Alert> : null}
        {groups.length === 0 ? (
          <p className="text-body-sm text-on-surface-variant">{t('noSharedProgram')}</p>
        ) : groups.length === 1 ? (
          <p className="text-body-md text-on-surface">
            {t('programIs', { program: groups[0]!.label })}
          </p>
        ) : (
          <Field
            id="change-trainer-program"
            label={t('program')}
            helper={people > 1 ? t('programHelp', { count: people }) : undefined}
          >
            <Select
              id="change-trainer-program"
              value={group?.key ?? ''}
              onChange={(event) => {
                setGroupKey(event.target.value);
                setTrainerId('');
              }}
            >
              {groups.map((item) => (
                <option key={item.key} value={item.key}>
                  {item.label}
                </option>
              ))}
            </Select>
          </Field>
        )}
        {group ? (
          <>
            <Field
              id="change-trainer-trainer"
              label={t('trainer')}
              helper={sorted.some((trainer) => trainer.teaches) ? undefined : t('nobodyTeaches')}
              error={errors.trainerId}
            >
              <Select
                id="change-trainer-trainer"
                value={chosen}
                onChange={(event) => setTrainerId(event.target.value)}
              >
                {sorted.map((trainer) => (
                  <option key={trainer.id} value={trainer.id}>
                    {t(trainer.teaches ? 'option' : 'optionOther', {
                      name: trainer.name,
                      count: trainer.activeCount,
                    })}
                  </option>
                ))}
                <option value={UNASSIGNED}>{t('unassigned')}</option>
              </Select>
            </Field>
            <Field
              id="change-trainer-reason"
              label={t('reason')}
              required
              helper={t('reasonHelp')}
              error={errors.reason}
            >
              <Textarea
                id="change-trainer-reason"
                rows={3}
                maxLength={300}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                aria-invalid={Boolean(errors.reason)}
              />
            </Field>
            <p className="text-caption text-on-surface-variant">{t('emails')}</p>
          </>
        ) : null}
      </div>
    </Dialog>
  );
}
