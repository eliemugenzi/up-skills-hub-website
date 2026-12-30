'use client';

import {
  formatRwf,
  type Payment,
  PaymentStatus,
  SimulatedAnswer,
  formatPhone,
} from '@up-skills-hub/shared';
import { LoaderCircle, Smartphone } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import {
  cancelPaymentAction,
  paymentStatusAction,
  simulatePaymentAction,
} from '@/app/(public)/jobs/new/actions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';

/** How often the prompt asks the API whether the payment changed. */
export const POLL_MS = 3000;

/** Whole seconds left before `expiresAt`, never below 0. */
export function secondsLeft(expiresAt: string | null, now = Date.now()): number {
  if (!expiresAt) return 0;
  return Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now) / 1000));
}

/** "2:00", "0:09". */
export function formatCountdown(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/**
 * M6 "Check your phone": the mobile money prompt, simulated because no
 * payment provider is connected. It counts down to the prompt's expiry and
 * asks the API every few seconds whether the payment changed; Approve and
 * Decline stand in for the payer's answer on their phone (the API turns the
 * answer into a signed webhook, as a real provider would send). No PIN is
 * ever asked for. `onSettled` gets the payment once it is paid or failed.
 */
export function PaymentPrompt({
  payment,
  methodLabel,
  onSettled,
}: {
  payment: Payment;
  methodLabel: string;
  onSettled: (payment: Payment) => void;
}) {
  const t = useTranslations('PostJob.prompt');
  const [left, setLeft] = useState(() => secondsLeft(payment.expiresAt));
  const [error, setError] = useState<string | null>(null);
  const [pending, startWork] = useTransition();
  const settled = useRef(false);

  const settle = useCallback(
    (next: Payment) => {
      if (settled.current || next.status === PaymentStatus.PENDING) return;
      settled.current = true;
      onSettled(next);
    },
    [onSettled],
  );

  const check = useCallback(async () => {
    const result = await paymentStatusAction(payment.id);
    if (result.ok) settle(result.data.payment);
  }, [payment.id, settle]);

  useEffect(() => {
    const timer = setInterval(() => setLeft(secondsLeft(payment.expiresAt)), 1000);
    const poll = setInterval(() => void check(), POLL_MS);
    return () => {
      clearInterval(timer);
      clearInterval(poll);
    };
  }, [payment.expiresAt, check]);

  // At 0:00 the API marks the prompt timed out; ask at once instead of waiting for the next poll.
  useEffect(() => {
    if (left === 0) void check();
  }, [left, check]);

  const answer = (choice: SimulatedAnswer) =>
    startWork(async () => {
      setError(null);
      const result = await simulatePaymentAction(payment.id, choice);
      if (result.ok) settle(result.data.payment);
      else {
        setError(result.message);
        await check();
      }
    });

  const cancel = () =>
    startWork(async () => {
      const result = await cancelPaymentAction(payment.id);
      if (result.ok) settle(result.data.payment);
      else await check();
    });

  return (
    <Dialog
      open
      onClose={() => (pending ? undefined : cancel())}
      title={t('title', { amount: formatRwf(payment.amountRwf) })}
      closeLabel={t('cancel')}
      footer={
        <div className="flex w-full flex-col-reverse gap-sm sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={cancel} disabled={pending}>
            {t('cancel')}
          </Button>
          <Button
            variant="secondary"
            onClick={() => answer(SimulatedAnswer.DECLINE)}
            disabled={pending || left === 0}
          >
            {t('decline')}
          </Button>
          <Button onClick={() => answer(SimulatedAnswer.APPROVE)} disabled={pending || left === 0}>
            {pending ? t('working') : t('approve')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-lg text-center">
        <span className="inline-flex size-20 items-center justify-center rounded-full bg-primary-container text-primary">
          <Smartphone className="size-9" strokeWidth={1.75} aria-hidden />
        </span>
        <p className="text-body-md text-on-surface-variant">
          {t.rich('text', {
            method: methodLabel,
            phone: payment.phone ? formatPhone(payment.phone) : '',
            b: (chunks) => <strong className="text-on-surface">{chunks}</strong>,
          })}
        </p>
        <p
          className="inline-flex items-center gap-sm rounded-full border border-outline bg-surface-alt px-lg py-sm"
          role="timer"
          aria-label={t('timerLabel')}
        >
          <LoaderCircle
            className="size-5 text-primary motion-safe:animate-spin"
            strokeWidth={1.75}
            aria-hidden
          />
          <span className="text-label text-on-surface tabular-nums">
            {t('remaining', { time: formatCountdown(left) })}
          </span>
        </p>
        {error ? (
          <Alert tone="error" className="w-full text-left">
            {error}
          </Alert>
        ) : null}
      </div>
    </Dialog>
  );
}
