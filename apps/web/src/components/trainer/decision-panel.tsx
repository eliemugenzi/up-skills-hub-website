'use client';

import { CERTIFICATE_REQUEST_LIMITS, TrainerDecision } from '@up-skills-hub/shared';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { trainerDecisionAction } from '@/app/trainer/actions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { describedBy, Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

type Returning = typeof TrainerDecision.REQUEST_CHANGES | typeof TrainerDecision.REJECT;

/**
 * TR1 Trainer decision (FR-CRT-12): approve for the admin with an optional
 * staff-only note, or send it back / reject with a note the person sees.
 */
export function DecisionPanel({ id, personName }: { id: string; personName: string }) {
  const t = useTranslations('TrainerRequests.detail');
  const router = useRouter();
  const toast = useToast();
  const [note, setNote] = useState('');
  const [dialog, setDialog] = useState<Returning | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const decide = (decision: TrainerDecision, text: string, done: string) =>
    startTransition(async () => {
      setMessage(null);
      const result = await trainerDecisionAction(id, { decision, note: text });
      if (!result.ok) {
        setMessage(result.fieldErrors?.note ?? result.message ?? t('failed'));
        return;
      }
      setDialog(null);
      toast(done);
      router.push('/trainer/requests');
      router.refresh();
    });

  return (
    <section
      aria-labelledby="trainer-decision"
      className="flex flex-col gap-lg rounded-lg border border-outline bg-surface p-lg"
    >
      <h2 id="trainer-decision" className="text-h4 text-on-surface">
        {t('decision')}
      </h2>
      {message && !dialog ? <Alert tone="error">{message}</Alert> : null}
      <Field
        id="decision-note"
        label={t('noteToAdmin')}
        optionalLabel={t('optional')}
        helper={t('noteToAdminHelp')}
      >
        <Textarea
          id="decision-note"
          rows={3}
          value={note}
          maxLength={CERTIFICATE_REQUEST_LIMITS.note}
          onChange={(event) => setNote(event.target.value)}
          placeholder={t('notePlaceholder')}
          aria-describedby={describedBy('decision-note', { helper: true })}
          className="min-h-24"
        />
      </Field>
      <div className="flex flex-col gap-sm">
        <Button
          onClick={() => decide(TrainerDecision.APPROVE, note, t('approved'))}
          disabled={pending}
          aria-busy={pending && !dialog ? true : undefined}
        >
          {t('approve')}
        </Button>
        <Button
          variant="secondary"
          onClick={() => setDialog(TrainerDecision.REQUEST_CHANGES)}
          disabled={pending}
        >
          {t('requestChanges')}
        </Button>
        <Button
          variant="ghost"
          className="text-error hover:bg-error-container"
          onClick={() => setDialog(TrainerDecision.REJECT)}
          disabled={pending}
        >
          {t('reject')}
        </Button>
      </div>
      {dialog ? (
        <ReturnDialog
          decision={dialog}
          personName={personName}
          pending={pending}
          message={message}
          onClose={() => {
            setDialog(null);
            setMessage(null);
          }}
          onConfirm={(text) =>
            decide(dialog, text, dialog === TrainerDecision.REJECT ? t('rejected') : t('returned'))
          }
        />
      ) : null}
    </section>
  );
}

/** The note is required to send a request back or reject it (FR-CRT-12). */
export function ReturnDialog({
  decision,
  personName,
  pending,
  message,
  onClose,
  onConfirm,
}: {
  decision: Returning;
  personName: string;
  pending: boolean;
  message: string | null;
  onClose: () => void;
  onConfirm: (note: string) => void;
}) {
  const t = useTranslations('TrainerRequests.detail');
  const reject = decision === TrainerDecision.REJECT;
  const [text, setText] = useState('');
  const [error, setError] = useState<string | undefined>();
  const confirm = () => {
    if (!text.trim()) {
      setError(reject ? t('reasonRequired') : t('noteRequired'));
      return;
    }
    onConfirm(text.trim());
  };
  return (
    <Dialog
      open
      onClose={onClose}
      title={reject ? t('rejectTitle') : t('changesTitle')}
      closeLabel={t('close')}
      footer={
        <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button
            variant={reject ? 'destructive' : 'primary'}
            onClick={confirm}
            disabled={pending}
            aria-busy={pending || undefined}
          >
            {reject ? t('confirmReject') : t('send')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-md">
        <p className="text-body-md text-on-surface">
          {t(reject ? 'rejectText' : 'changesText', { name: personName })}
        </p>
        {message ? <Alert tone="error">{message}</Alert> : null}
        <Field id="return-note" label={t(reject ? 'reason' : 'note')} required error={error}>
          <Textarea
            id="return-note"
            rows={4}
            value={text}
            maxLength={CERTIFICATE_REQUEST_LIMITS.note}
            onChange={(event) => {
              setText(event.target.value);
              setError(undefined);
            }}
            aria-required
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy('return-note', { error })}
          />
        </Field>
      </div>
    </Dialog>
  );
}
