'use client';

import {
  INTERNSHIP_TRACKS,
  type InternshipTrack,
  MemberKind,
  RegistrationStatus,
  type TrainerPlanItem,
} from '@up-skills-hub/shared';
import { CircleCheck, UserPlus, XCircle } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import {
  cancelRegistrationAction,
  confirmRegistrationAction,
  createAccountAction,
} from '@/app/admin/registrations/actions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/input';

const OPEN: readonly RegistrationStatus[] = [
  RegistrationStatus.NEW,
  RegistrationStatus.PAYMENT_RECEIVED,
  RegistrationStatus.CONFIRMED,
];

/**
 * The foot of the Ad7 detail: the next step for this registration's status
 * (confirm, then create the account; locked until the payment is recorded),
 * and "Cancel registration" while no account exists. One primary button.
 */
export function RegistrationActions({
  registration,
  feeLabel,
}: {
  registration: {
    id: string;
    status: RegistrationStatus;
    track: MemberKind;
    fullName: string;
    email: string;
    memberId: string | null;
    internshipTrack: InternshipTrack | null;
    /** FR-ID-01: the ID the account would get now. */
    nextMemberId: string | null;
    /** FR-TRA-02: the suggested trainer per program. */
    trainerPlan: TrainerPlanItem[];
  };
  feeLabel: string;
}) {
  const t = useTranslations('AdminRegistrations');
  const common = useTranslations('Common');
  const [area, setArea] = useState<InternshipTrack | ''>(registration.internshipTrack ?? '');
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [reason, setReason] = useState('');
  const { id, status, track } = registration;
  const createLabel =
    track === MemberKind.INTERN ? t('actions.createIntern') : t('actions.createTrainee');

  const run = (action: () => Promise<{ ok: boolean; message?: string }>, after?: () => void) =>
    startTransition(async () => {
      setError(null);
      const result = await action();
      if (result.ok) after?.();
      else setError(result.message ?? t('errors.generic'));
    });

  const createAccount = () =>
    startTransition(async () => {
      setError(null);
      if (track === MemberKind.INTERN && !area) {
        setError(t('actions.areaRequired'));
        document.getElementById(`area-${id}`)?.focus();
        return;
      }
      const trainers = registration.trainerPlan
        // The internship's suggestion depends on the area; a changed area is matched again by the API.
        .filter((item) => !(item.internshipTrack && area !== registration.internshipTrack))
        .filter((item) => picks[item.programId] !== undefined)
        .map((item) => ({
          programId: item.programId,
          trainerId: picks[item.programId] === UNASSIGNED ? null : picks[item.programId]!,
        }));
      const result = await createAccountAction(id, area || null, trainers);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      const { memberId, created } = result.data;
      const names = registration.trainerPlan
        .map((item) => {
          const chosen = picks[item.programId] ?? item.suggestedTrainerId ?? UNASSIGNED;
          return item.trainers.find((trainer) => trainer.id === chosen)?.name;
        })
        .filter(Boolean);
      const message = created
        ? t('actions.accountCreated', {
            kind: t(`kinds.${track}`),
            memberId,
            email: registration.email,
          })
        : t('actions.programsAdded', { memberId, email: registration.email });
      setDone(
        names.length
          ? `${message} ${t('trainer.created', { names: [...new Set(names)].join(', ') })}`
          : message,
      );
    });

  return (
    <div className="flex flex-col gap-lg border-t border-outline pt-xl">
      {error ? <Alert tone="error">{error}</Alert> : null}
      {done ? <Alert tone="success">{done}</Alert> : null}
      {status === RegistrationStatus.ACCOUNT_CREATED && !done && registration.memberId ? (
        <Alert tone="success">
          {t('actions.accountExists', { memberId: registration.memberId })}
        </Alert>
      ) : null}
      {status === RegistrationStatus.CANCELLED ? (
        <Alert tone="info">{t('actions.cancelled')}</Alert>
      ) : null}

      {/* Full width above the buttons: squeezed into the button row it wrapped word by word. */}
      {status === RegistrationStatus.CONFIRMED && registration.trainerPlan.length ? (
        <TrainerPlan
          plan={registration.trainerPlan}
          picks={picks}
          onPick={(programId, value) => setPicks((current) => ({ ...current, [programId]: value }))}
          areaChanged={area !== (registration.internshipTrack ?? '')}
        />
      ) : null}
      {OPEN.includes(status) ? (
        <div className="flex flex-col-reverse gap-md sm:flex-row sm:items-center sm:justify-between">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setCancelOpen(true)}
            disabled={pending}
            className="text-error hover:bg-error-container"
          >
            <XCircle className="size-5" strokeWidth={1.75} aria-hidden />
            {t('actions.cancel')}
          </Button>
          <div className="flex flex-col items-stretch gap-sm sm:items-end">
            {track === MemberKind.INTERN && status === RegistrationStatus.CONFIRMED ? (
              <Field id={`area-${id}`} label={t('actions.area')} required className="sm:w-72">
                <Select
                  id={`area-${id}`}
                  value={area}
                  aria-required
                  onChange={(event) => setArea(event.target.value as InternshipTrack | '')}
                >
                  <option value="" disabled>
                    {t('actions.areaPlaceholder')}
                  </option>
                  {INTERNSHIP_TRACKS.map((value) => (
                    <option key={value} value={value}>
                      {common(`internshipTracks.${value}`)} ({value})
                    </option>
                  ))}
                </Select>
              </Field>
            ) : null}
            {registration.nextMemberId && area === (registration.internshipTrack ?? '') ? (
              <p className="text-caption text-on-surface-variant">
                {t.rich('actions.nextId', {
                  memberId: registration.nextMemberId,
                  id: (chunks) => (
                    <span className="font-semibold tabular-nums text-on-surface">{chunks}</span>
                  ),
                })}
              </p>
            ) : registration.nextMemberId && track === MemberKind.INTERN ? (
              <p className="text-caption text-on-surface-variant">{t('actions.nextIdArea')}</p>
            ) : null}
            {status === RegistrationStatus.NEW ? (
              <>
                <p id={`unlock-${id}`} className="text-caption text-on-surface-variant">
                  {t('actions.unlockPayment', { fee: feeLabel })}
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  disabled
                  aria-describedby={`unlock-${id}`}
                >
                  <UserPlus className="size-5" strokeWidth={1.75} aria-hidden />
                  {createLabel}
                </Button>
              </>
            ) : null}
            {status === RegistrationStatus.PAYMENT_RECEIVED ? (
              <Button
                type="button"
                disabled={pending}
                onClick={() => run(() => confirmRegistrationAction(id))}
              >
                <CircleCheck className="size-5" strokeWidth={1.75} aria-hidden />
                {pending ? t('actions.confirming') : t('actions.confirm')}
              </Button>
            ) : null}
            {status === RegistrationStatus.CONFIRMED ? (
              <Button type="button" disabled={pending} onClick={createAccount}>
                <UserPlus className="size-5" strokeWidth={1.75} aria-hidden />
                {pending ? t('actions.creating') : createLabel}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      <Dialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title={t('cancelDialog.title')}
        closeLabel={t('close')}
        footer={
          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => setCancelOpen(false)}>
              {t('cancelDialog.keep')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={pending}
              onClick={() =>
                run(
                  () => cancelRegistrationAction(id, { reason: reason.trim() || null }),
                  () => setCancelOpen(false),
                )
              }
            >
              {pending ? t('cancelDialog.working') : t('cancelDialog.confirm')}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-lg">
          <p className="text-body-md text-on-surface">
            {t('cancelDialog.text', { name: registration.fullName })}
          </p>
          <Field
            id={`cancel-reason-${id}`}
            label={t('cancelDialog.reason')}
            helper={t('cancelDialog.reasonHelp')}
          >
            <Textarea
              id={`cancel-reason-${id}`}
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              aria-describedby={`cancel-reason-${id}-helper`}
            />
          </Field>
        </div>
      </Dialog>
    </div>
  );
}

const UNASSIGNED = 'unassigned';

/**
 * Ad7 Trainer section (FR-TRA-02/03, FR-TRA-04): one row per program with
 * the suggested trainer (fewest active trainees), any other trainer, or
 * Unassigned. A program nobody teaches yet says so and links to inviting one.
 */
function TrainerPlan({
  plan,
  picks,
  onPick,
  areaChanged,
}: {
  plan: TrainerPlanItem[];
  picks: Record<string, string>;
  onPick: (programId: string, value: string) => void;
  areaChanged: boolean;
}) {
  const t = useTranslations('AdminRegistrations.trainer');
  const label = (item: TrainerPlanItem) => {
    const name = item.optionLabel ? `${item.programName} · ${item.optionLabel}` : item.programName;
    return item.code ? `${name} (${item.code})` : name;
  };
  return (
    <section
      aria-labelledby="trainer-plan-title"
      className="flex w-full flex-col gap-md rounded-lg border border-outline bg-surface-alt p-md"
    >
      <div className="flex flex-col gap-xs">
        <h3 id="trainer-plan-title" className="text-label text-on-surface">
          {t('title')}
        </h3>
        <p className="text-caption text-on-surface-variant">{t('intro')}</p>
      </div>
      {plan.map((item) => {
        const fieldId = `trainer-plan-${item.programId}`;
        if (item.internshipTrack && areaChanged) {
          return (
            <p key={item.programId} className="text-body-sm text-on-surface-variant">
              {t('areaChanged', { program: label(item) })}
            </p>
          );
        }
        if (!item.trainers.length) {
          return (
            <div key={item.programId} className="flex flex-col gap-xs text-body-sm">
              <span className="text-label text-on-surface">{label(item)}</span>
              <p className="text-on-surface-variant">
                {t.rich('noTrainers', {
                  link: (chunks) => (
                    <Link href="/admin/settings" className="text-primary underline focus-ring">
                      {chunks}
                    </Link>
                  ),
                })}
              </p>
            </div>
          );
        }
        const value = picks[item.programId] ?? item.suggestedTrainerId ?? UNASSIGNED;
        return (
          <Field
            key={item.programId}
            id={fieldId}
            label={label(item)}
            helper={item.suggestedTrainerId ? t('suggestedHelp') : t('nobodyTeaches')}
          >
            <Select
              id={fieldId}
              value={value}
              onChange={(event) => onPick(item.programId, event.target.value)}
            >
              {item.trainers.map((trainer) => (
                <option key={trainer.id} value={trainer.id}>
                  {t(
                    trainer.id === item.suggestedTrainerId
                      ? 'optionSuggested'
                      : trainer.teaches
                        ? 'option'
                        : 'optionOther',
                    { name: trainer.name, count: trainer.activeCount },
                  )}
                </option>
              ))}
              <option value={UNASSIGNED}>{t('unassigned')}</option>
            </Select>
          </Field>
        );
      })}
      <p className="text-caption text-on-surface-variant">{t('later')}</p>
    </section>
  );
}
