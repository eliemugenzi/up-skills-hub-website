'use client';

import {
  INTERNSHIP_TRACKS,
  type InternshipTrack,
  MemberKind,
  RegistrationStatus,
} from '@up-skills-hub/shared';
import { CircleCheck, UserPlus, XCircle } from 'lucide-react';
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
      const result = await createAccountAction(id, area || null);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      const { memberId, created } = result.data;
      setDone(
        created
          ? t('actions.accountCreated', {
              kind: t(`kinds.${track}`),
              memberId,
              email: registration.email,
            })
          : t('actions.programsAdded', { memberId, email: registration.email }),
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
