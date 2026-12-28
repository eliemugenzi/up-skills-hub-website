'use client';

import {
  type AdminEnrolmentProgress,
  type FeeMonth,
  FeeMonthStatus,
  formatDate,
  formatRwf,
  PAYMENT_METHODS,
  type PaymentMethod,
} from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { deleteFeeAction, recordFeeAction, saveProgressAction } from '@/app/admin/trainees/actions';
import { kigaliToday } from '@/components/admin/registrations/registration-format';
import { FEE_TONES, monthLabel } from '@/components/trainee/program/program-format';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';

type Errors = Record<string, string>;

/**
 * T7 staff side (FR-TRN-01) for one training enrolment: start date, class
 * schedule, topics covered and the current one, then the fee months with
 * "Record payment" and "Remove" (for mistakes). What the trainee sees on My
 * program comes from here.
 */
export function ProgramProgress({
  traineeId,
  name,
  progress,
}: {
  traineeId: string;
  name: string;
  progress: AdminEnrolmentProgress;
}) {
  const t = useTranslations('AdminTrainees.progress');
  const [startedOn, setStartedOn] = useState(progress.startedOn);
  const [schedule, setSchedule] = useState(progress.schedule ?? '');
  const [covered, setCovered] = useState<string[]>(progress.topicsCovered);
  const [current, setCurrent] = useState(progress.currentTopic ?? '');
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [recording, setRecording] = useState<FeeMonth | null>(null);
  const [pending, startTransition] = useTransition();
  const ids = (key: string) => `${progress.enrolmentId}-${key}`;

  const toggle = (topic: string, on: boolean) => {
    setCovered((list) => (on ? [...list, topic] : list.filter((item) => item !== topic)));
    if (on && current === topic) setCurrent('');
  };

  const save = () =>
    startTransition(async () => {
      setErrors({});
      setMessage(null);
      const result = await saveProgressAction(traineeId, progress.enrolmentId, {
        startedOn,
        schedule,
        topicsCovered: covered,
        currentTopic: current || null,
      });
      if (result.ok) setMessage({ tone: 'success', text: t('saved') });
      else {
        setErrors(result.fieldErrors ?? {});
        setMessage({ tone: 'error', text: result.message });
      }
    });

  const remove = (row: FeeMonth) =>
    startTransition(async () => {
      if (
        !row.payment ||
        !window.confirm(t('fees.removeConfirm', { month: monthLabel(row.month) }))
      )
        return;
      setMessage(null);
      const result = await deleteFeeAction(traineeId, progress.enrolmentId, row.payment.id);
      if (!result.ok) setMessage({ tone: 'error', text: result.message });
    });

  return (
    <section
      aria-labelledby={ids('title')}
      className="flex flex-col gap-lg rounded-lg border border-outline bg-surface p-lg sm:p-xl"
    >
      <div className="flex flex-col gap-xs">
        <h2 id={ids('title')} className="text-h4 text-on-surface">
          {name}
        </h2>
        <p className="text-body-sm text-on-surface-variant">{t('intro')}</p>
      </div>

      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}

      <div className="grid gap-lg sm:grid-cols-2">
        <Field id={ids('started')} label={t('startedOn')} required error={errors.startedOn}>
          <Input
            id={ids('started')}
            type="date"
            value={startedOn}
            max={kigaliToday()}
            onChange={(event) => setStartedOn(event.target.value)}
            aria-invalid={Boolean(errors.startedOn)}
          />
        </Field>
        <Field
          id={ids('schedule')}
          label={t('schedule')}
          optionalLabel={t('optional')}
          helper={t('scheduleHelp')}
          error={errors.schedule}
        >
          <Input
            id={ids('schedule')}
            value={schedule}
            maxLength={120}
            placeholder={t('schedulePlaceholder')}
            onChange={(event) => setSchedule(event.target.value)}
          />
        </Field>
      </div>

      {progress.topics.length ? (
        <>
          <fieldset className="flex flex-col gap-xs">
            <legend className="mb-xs text-label text-on-surface">
              {t('topicsCovered', { covered: covered.length, total: progress.topics.length })}
            </legend>
            <div className="grid gap-x-lg sm:grid-cols-2">
              {progress.topics.map((topic, index) => (
                <Checkbox
                  key={topic}
                  id={ids(`topic-${index}`)}
                  label={topic}
                  checked={covered.includes(topic)}
                  onChange={(event) => toggle(topic, event.target.checked)}
                />
              ))}
            </div>
            {errors.topicsCovered ? (
              <p className="text-caption text-error">{errors.topicsCovered}</p>
            ) : null}
          </fieldset>
          <Field
            id={ids('current')}
            label={t('currentTopic')}
            error={errors.currentTopic}
            className="sm:max-w-80"
          >
            <Select
              id={ids('current')}
              value={current}
              onChange={(event) => setCurrent(event.target.value)}
            >
              <option value="">{t('noCurrent')}</option>
              {progress.topics
                .filter((topic) => !covered.includes(topic))
                .map((topic) => (
                  <option key={topic} value={topic}>
                    {topic}
                  </option>
                ))}
            </Select>
          </Field>
        </>
      ) : (
        <p className="text-body-sm text-on-surface-variant">{t('noTopics')}</p>
      )}

      <Button
        type="button"
        variant="secondary"
        onClick={save}
        disabled={pending}
        className="self-start"
      >
        {t('save')}
      </Button>

      <div className="flex flex-col gap-md border-t border-outline pt-lg">
        <div className="flex flex-col gap-xs">
          <h3 className="text-label text-on-surface">{t('fees.title')}</h3>
          <p className="text-caption text-on-surface-variant">
            {progress.fees.amountRwf === null
              ? t('fees.noFee')
              : t('fees.amount', {
                  amount: formatRwf(progress.fees.amountRwf),
                  frequency: progress.fees.frequency ?? 'MONTHLY',
                })}
          </p>
        </div>
        {progress.fees.months.length ? (
          <div className="overflow-x-auto rounded-lg border border-outline">
            <table className="w-full text-left text-body-sm">
              <thead className="bg-surface-alt text-overline text-on-surface-variant uppercase">
                <tr>
                  <th scope="col" className="px-md py-sm">
                    {t('fees.month')}
                  </th>
                  <th scope="col" className="px-md py-sm">
                    {t('fees.status')}
                  </th>
                  <th scope="col" className="px-md py-sm">
                    {t('fees.payment')}
                  </th>
                  <th scope="col" className="px-md py-sm">
                    <span className="sr-only">{t('fees.actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {progress.fees.months.map((row) => (
                  <tr key={row.month}>
                    <th
                      scope="row"
                      className="px-md py-md text-label whitespace-nowrap text-on-surface"
                    >
                      {monthLabel(row.month)}
                    </th>
                    <td className="px-md py-md">
                      <Badge tone={FEE_TONES[row.status]}>
                        {t(`fees.statuses.${row.status}`, { date: formatDate(row.dueOn) })}
                      </Badge>
                    </td>
                    <td className="px-md py-md text-on-surface">
                      {row.payment ? (
                        <>
                          <span className="tabular-nums">{formatRwf(row.payment.amountRwf)}</span>
                          <span className="block text-caption text-on-surface-variant">
                            {t(`methods.${row.payment.method}`)} · {formatDate(row.payment.paidOn)}
                            {row.payment.reference ? ` · ${row.payment.reference}` : ''}
                          </span>
                        </>
                      ) : (
                        <span className="text-on-surface-variant">—</span>
                      )}
                    </td>
                    <td className="px-md py-md text-right">
                      {row.status === FeeMonthStatus.PAID ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="compact"
                          disabled={pending}
                          onClick={() => remove(row)}
                          aria-label={t('fees.removeFor', { month: monthLabel(row.month) })}
                        >
                          {t('fees.remove')}
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="ghost"
                          size="compact"
                          disabled={pending}
                          onClick={() => setRecording(row)}
                          aria-label={t('fees.recordFor', { month: monthLabel(row.month) })}
                        >
                          {t('fees.record')}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-body-sm text-on-surface-variant">{t('fees.none')}</p>
        )}
      </div>

      {recording ? (
        <RecordPaymentDialog
          key={recording.month}
          title={t('fees.dialogTitle', { month: monthLabel(recording.month) })}
          amountRwf={recording.amountRwf}
          onSubmit={(values) =>
            recordFeeAction(traineeId, progress.enrolmentId, { month: recording.month, ...values })
          }
          onClose={() => setRecording(null)}
        />
      ) : null}
    </section>
  );
}

type PaymentValues = {
  amountRwf: string;
  method: PaymentMethod;
  reference: string;
  paidOn: string;
};

/** Records a fee paid to Up Skills Hub: a T7 month or the I2 mentorship fee. */
export function RecordPaymentDialog({
  title,
  amountRwf,
  onSubmit,
  onClose,
}: {
  title: string;
  amountRwf: number;
  onSubmit: (
    values: PaymentValues,
  ) => Promise<{ ok: true } | { ok: false; message: string; fieldErrors?: Errors }>;
  onClose: () => void;
}) {
  const t = useTranslations('AdminTrainees.progress');
  const [amount, setAmount] = useState(String(amountRwf));
  const [method, setMethod] = useState<PaymentMethod>('MTN_MOMO');
  const [reference, setReference] = useState('');
  const [paidOn, setPaidOn] = useState(kigaliToday());
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const id = (key: string) => `fee-${key}`;

  const submit = () =>
    startTransition(async () => {
      setErrors({});
      setError(null);
      const result = await onSubmit({ amountRwf: amount, method, reference, paidOn });
      if (result.ok) onClose();
      else {
        setErrors(result.fieldErrors ?? {});
        if (!result.fieldErrors) setError(result.message);
      }
    });

  return (
    <Dialog
      open
      onClose={onClose}
      title={title}
      closeLabel={t('fees.cancel')}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose}>
            {t('fees.cancel')}
          </Button>
          <Button type="button" onClick={submit} disabled={pending}>
            {t('fees.confirm')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-lg">
        {error ? <Alert tone="error">{error}</Alert> : null}
        <Field id={id('amount')} label={t('fees.amountLabel')} required error={errors.amountRwf}>
          <Input
            id={id('amount')}
            inputMode="numeric"
            value={amount}
            suffix="RWF"
            onChange={(event) => setAmount(event.target.value.replace(/[^\d]/g, ''))}
            aria-invalid={Boolean(errors.amountRwf)}
          />
        </Field>
        <Field id={id('method')} label={t('fees.methodLabel')} required error={errors.method}>
          <Select
            id={id('method')}
            value={method}
            onChange={(event) => setMethod(event.target.value as PaymentMethod)}
          >
            {PAYMENT_METHODS.map((value) => (
              <option key={value} value={value}>
                {t(`methods.${value}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          id={id('reference')}
          label={t('fees.referenceLabel')}
          required={method !== 'CASH'}
          optionalLabel={t('optional')}
          error={errors.reference}
        >
          <Input
            id={id('reference')}
            value={reference}
            maxLength={60}
            onChange={(event) => setReference(event.target.value)}
            aria-invalid={Boolean(errors.reference)}
          />
        </Field>
        <Field id={id('paid')} label={t('fees.paidOnLabel')} required error={errors.paidOn}>
          <Input
            id={id('paid')}
            type="date"
            value={paidOn}
            max={kigaliToday()}
            onChange={(event) => setPaidOn(event.target.value)}
            aria-invalid={Boolean(errors.paidOn)}
          />
        </Field>
      </div>
    </Dialog>
  );
}
