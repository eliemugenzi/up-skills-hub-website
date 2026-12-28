'use client';

import {
  type AdminInternRecord,
  type Deliverable,
  DELIVERABLE_COMMENT_MAX,
  DELIVERABLE_TITLE_MAX,
  DeliverableReview,
  DeliverableStatus,
  formatDate,
  formatRwf,
  INTERNSHIP_MEETING_MAX,
  INTERNSHIP_PROJECT_DESCRIPTION_MAX,
  INTERNSHIP_PROJECT_TITLE_MAX,
} from '@up-skills-hub/shared';
import { FileText } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import {
  addDeliverableAction,
  deleteMentorshipFeeAction,
  recordMentorshipFeeAction,
  removeDeliverableAction,
  reviewDeliverableAction,
  saveInternshipAction,
  updateDeliverableAction,
} from '@/app/admin/trainees/actions';
import { kigaliToday } from '@/components/admin/registrations/registration-format';
import { fileSize } from '@/components/messages/messages-format';
import { DELIVERABLE_TONES } from '@/components/trainee/internship/internship-format';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { RecordPaymentDialog } from './program-progress';

type Errors = Record<string, string>;
type Message = { tone: 'success' | 'error'; text: string } | null;

/**
 * I2 staff side (FR-INT-01) for one internship: level (sets the fees),
 * length, agreement, mentor and next meeting, the project, its
 * deliverables with the intern's submissions (approve or ask for changes),
 * and the mentorship fee. The intern's My internship page shows all of it.
 */
export function InternshipRecord({
  traineeId,
  record,
}: {
  traineeId: string;
  record: AdminInternRecord;
}) {
  const t = useTranslations('AdminTrainees.internship');
  const { details } = record;
  const [form, setForm] = useState({
    levelId: details.levelId ?? '',
    durationMonths: details.durationMonths ? String(details.durationMonths) : '',
    agreementSignedOn: details.agreementSignedOn ?? '',
    mentorId: details.mentorId ?? '',
    nextMeeting: details.nextMeeting ?? '',
    projectTitle: details.projectTitle ?? '',
    projectDescription: details.projectDescription ?? '',
  });
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<Message>(null);
  const [recording, setRecording] = useState(false);
  const [pending, startTransition] = useTransition();
  const set = (key: keyof typeof form) => (value: string) =>
    setForm((current) => ({ ...current, [key]: value }));
  const mentor = record.mentors.find((item) => item.id === form.mentorId);
  const id = (key: string) => `internship-${key}`;

  const save = () =>
    startTransition(async () => {
      setErrors({});
      setMessage(null);
      const result = await saveInternshipAction(traineeId, record.enrolmentId, {
        levelId: form.levelId || null,
        durationMonths: form.durationMonths || null,
        agreementSignedOn: form.agreementSignedOn || null,
        mentorId: form.mentorId || null,
        nextMeeting: form.nextMeeting,
        projectTitle: form.projectTitle,
        projectDescription: form.projectDescription,
      });
      if (result.ok) setMessage({ tone: 'success', text: t('saved') });
      else {
        setErrors(result.fieldErrors ?? {});
        setMessage({ tone: 'error', text: result.message });
      }
    });

  const removeFee = () =>
    startTransition(async () => {
      const payment = record.mentorshipFee?.payment;
      if (!payment || !window.confirm(t('fee.removeConfirm'))) return;
      const result = await deleteMentorshipFeeAction(traineeId, record.enrolmentId, payment.id);
      if (!result.ok) setMessage({ tone: 'error', text: result.message });
    });

  return (
    <section
      aria-labelledby={id('title')}
      className="flex flex-col gap-lg rounded-lg border border-outline bg-surface p-lg sm:p-xl"
    >
      <div className="flex flex-col gap-xs">
        <h2 id={id('title')} className="text-h4 text-on-surface">
          {t('title')}
        </h2>
        <p className="text-body-sm text-on-surface-variant">{t('intro')}</p>
      </div>

      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}

      <div className="grid gap-lg sm:grid-cols-2">
        <Field id={id('level')} label={t('level')} helper={t('levelHelp')} error={errors.levelId}>
          <Select
            id={id('level')}
            value={form.levelId}
            onChange={(event) => set('levelId')(event.target.value)}
          >
            <option value="">{t('levelNone')}</option>
            {record.levels.map((level) => (
              <option key={level.id} value={level.id}>
                {t('levelOption', { level: level.level, fee: formatRwf(level.mentorshipFee) })}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          id={id('duration')}
          label={t('duration')}
          optionalLabel={t('optional')}
          helper={t('durationHelp')}
          error={errors.durationMonths}
        >
          <Input
            id={id('duration')}
            inputMode="numeric"
            value={form.durationMonths}
            suffix={t('months')}
            onChange={(event) => set('durationMonths')(event.target.value.replace(/[^\d]/g, ''))}
            aria-invalid={Boolean(errors.durationMonths)}
          />
        </Field>
        <Field
          id={id('agreement')}
          label={t('agreement')}
          optionalLabel={t('optional')}
          helper={t('agreementHelp')}
          error={errors.agreementSignedOn}
        >
          <Input
            id={id('agreement')}
            type="date"
            value={form.agreementSignedOn}
            max={kigaliToday()}
            onChange={(event) => set('agreementSignedOn')(event.target.value)}
            aria-invalid={Boolean(errors.agreementSignedOn)}
          />
        </Field>
        <Field
          id={id('mentor')}
          label={t('mentor')}
          helper={
            record.mentors.length
              ? mentor && !mentor.hasEmail
                ? t('mentorNoEmail')
                : t('mentorHelp')
              : t('mentorNone')
          }
          error={errors.mentorId}
        >
          <Select
            id={id('mentor')}
            value={form.mentorId}
            onChange={(event) => set('mentorId')(event.target.value)}
          >
            <option value="">{t('mentorUnset')}</option>
            {record.mentors.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} · {item.role}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          id={id('meeting')}
          label={t('meeting')}
          optionalLabel={t('optional')}
          helper={t('meetingHelp')}
          error={errors.nextMeeting}
          className="sm:col-span-2"
        >
          <Input
            id={id('meeting')}
            value={form.nextMeeting}
            maxLength={INTERNSHIP_MEETING_MAX}
            placeholder={t('meetingPlaceholder')}
            onChange={(event) => set('nextMeeting')(event.target.value)}
          />
        </Field>
        <Field
          id={id('project')}
          label={t('project')}
          optionalLabel={t('optional')}
          helper={t('projectHelp')}
          error={errors.projectTitle}
          className="sm:col-span-2"
        >
          <Input
            id={id('project')}
            value={form.projectTitle}
            maxLength={INTERNSHIP_PROJECT_TITLE_MAX}
            onChange={(event) => set('projectTitle')(event.target.value)}
            aria-invalid={Boolean(errors.projectTitle)}
          />
        </Field>
        <Field
          id={id('description')}
          label={t('description')}
          optionalLabel={t('optional')}
          error={errors.projectDescription}
          className="sm:col-span-2"
        >
          <Textarea
            id={id('description')}
            value={form.projectDescription}
            rows={3}
            maxLength={INTERNSHIP_PROJECT_DESCRIPTION_MAX}
            onChange={(event) => set('projectDescription')(event.target.value)}
          />
        </Field>
      </div>
      <Button
        type="button"
        variant="secondary"
        onClick={save}
        disabled={pending}
        className="self-start"
      >
        {t('save')}
      </Button>

      <Deliverables traineeId={traineeId} record={record} />

      <div className="flex flex-col gap-md border-t border-outline pt-lg">
        <div className="flex flex-col gap-xs">
          <h3 className="text-label text-on-surface">{t('fee.title')}</h3>
          <p className="text-caption text-on-surface-variant">
            {record.mentorshipFee
              ? t('fee.amount', { amount: formatRwf(record.mentorshipFee.amountRwf) })
              : t('fee.noLevel')}
          </p>
        </div>
        {record.mentorshipFee?.payment ? (
          <div className="flex flex-wrap items-center justify-between gap-md rounded-lg border border-outline p-md">
            <span className="flex flex-col text-body-sm text-on-surface">
              <span className="flex items-center gap-sm">
                <Badge tone="success">{t('fee.paid')}</Badge>
                <span className="tabular-nums">
                  {formatRwf(record.mentorshipFee.payment.amountRwf)}
                </span>
              </span>
              <span className="text-caption text-on-surface-variant">
                {t(`methods.${record.mentorshipFee.payment.method}`)} ·{' '}
                {formatDate(record.mentorshipFee.payment.paidOn)}
                {record.mentorshipFee.payment.reference
                  ? ` · ${record.mentorshipFee.payment.reference}`
                  : ''}
              </span>
            </span>
            <Button
              type="button"
              variant="ghost"
              size="compact"
              disabled={pending}
              onClick={removeFee}
            >
              {t('fee.remove')}
            </Button>
          </div>
        ) : record.mentorshipFee ? (
          <Button
            type="button"
            variant="secondary"
            size="compact"
            className="self-start"
            onClick={() => setRecording(true)}
          >
            {t('fee.record')}
          </Button>
        ) : null}
      </div>

      {recording && record.mentorshipFee ? (
        <RecordPaymentDialog
          title={t('fee.dialogTitle')}
          amountRwf={record.mentorshipFee.amountRwf}
          onSubmit={(values) => recordMentorshipFeeAction(traineeId, record.enrolmentId, values)}
          onClose={() => setRecording(false)}
        />
      ) : null}
    </section>
  );
}

function Deliverables({ traineeId, record }: { traineeId: string; record: AdminInternRecord }) {
  const t = useTranslations('AdminTrainees.internship');
  const [title, setTitle] = useState('');
  const [dueOn, setDueOn] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<Message>(null);
  const [editing, setEditing] = useState<Deliverable | null>(null);
  const [reviewing, setReviewing] = useState<Deliverable | null>(null);
  const [pending, startTransition] = useTransition();

  const add = () =>
    startTransition(async () => {
      setErrors({});
      setMessage(null);
      const result = await addDeliverableAction(traineeId, record.enrolmentId, {
        title,
        dueOn: dueOn || null,
      });
      if (result.ok) {
        setTitle('');
        setDueOn('');
      } else {
        setErrors(result.fieldErrors ?? {});
        if (!result.fieldErrors) setMessage({ tone: 'error', text: result.message });
      }
    });

  const remove = (item: Deliverable) =>
    startTransition(async () => {
      if (!window.confirm(t('deliverables.removeConfirm', { title: item.title }))) return;
      const result = await removeDeliverableAction(traineeId, record.enrolmentId, item.id);
      if (!result.ok) setMessage({ tone: 'error', text: result.message });
    });

  return (
    <div className="flex flex-col gap-md border-t border-outline pt-lg">
      <div className="flex flex-col gap-xs">
        <h3 className="text-label text-on-surface">{t('deliverables.title')}</h3>
        <p className="text-caption text-on-surface-variant">{t('deliverables.intro')}</p>
      </div>
      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}
      {record.deliverables.length ? (
        <ol className="divide-y divide-outline rounded-lg border border-outline">
          {record.deliverables.map((item, index) => (
            <li key={item.id} className="flex flex-col gap-sm p-md">
              <div className="flex flex-wrap items-start justify-between gap-sm">
                <div className="flex flex-col gap-xs">
                  <span className="text-label text-on-surface">
                    {index + 1}. {item.title}
                  </span>
                  <span className="flex flex-wrap items-center gap-sm text-caption text-on-surface-variant">
                    <Badge tone={DELIVERABLE_TONES[item.status]}>
                      {t(`deliverables.statuses.${item.status}`)}
                    </Badge>
                    {item.dueOn
                      ? t('deliverables.due', { date: formatDate(item.dueOn) })
                      : t('deliverables.noDue')}
                  </span>
                </div>
                <div className="flex flex-wrap gap-xs">
                  {item.status === DeliverableStatus.SUBMITTED ? (
                    <Button
                      type="button"
                      size="compact"
                      onClick={() => setReviewing(item)}
                      aria-label={t('deliverables.reviewFor', { title: item.title })}
                    >
                      {t('deliverables.review')}
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="ghost"
                    size="compact"
                    onClick={() => setEditing(item)}
                    aria-label={t('deliverables.editFor', { title: item.title })}
                  >
                    {t('deliverables.edit')}
                  </Button>
                  {item.submission ? null : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="compact"
                      disabled={pending}
                      onClick={() => remove(item)}
                      aria-label={t('deliverables.removeFor', { title: item.title })}
                    >
                      {t('deliverables.remove')}
                    </Button>
                  )}
                </div>
              </div>
              {item.submission ? (
                <div className="flex flex-col gap-xs text-caption text-on-surface-variant">
                  <a
                    href={item.submission.fileUrl}
                    target="_blank"
                    rel="noopener"
                    className="inline-flex items-center gap-xs self-start rounded-sm text-label text-primary hover:underline focus-ring"
                  >
                    <FileText className="size-4" strokeWidth={1.75} aria-hidden />
                    {item.submission.fileName} ({fileSize(item.submission.fileSize)})
                  </a>
                  <span>
                    {t('deliverables.submittedOn', {
                      date: formatDate(item.submission.submittedAt),
                    })}
                  </span>
                  {item.submission.note ? (
                    <span>{t('deliverables.note', { note: item.submission.note })}</span>
                  ) : null}
                </div>
              ) : null}
              {item.review?.comment ? (
                <p className="text-caption text-on-surface">
                  {t('deliverables.comment', { comment: item.review.comment })}
                </p>
              ) : null}
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-body-sm text-on-surface-variant">{t('deliverables.none')}</p>
      )}
      <div className="flex flex-col gap-md sm:flex-row sm:items-end">
        <Field
          id="deliverable-new-title"
          label={t('deliverables.newTitle')}
          error={errors.title}
          className="flex-1"
        >
          <Input
            id="deliverable-new-title"
            value={title}
            maxLength={DELIVERABLE_TITLE_MAX}
            onChange={(event) => setTitle(event.target.value)}
            aria-invalid={Boolean(errors.title)}
          />
        </Field>
        <Field
          id="deliverable-new-due"
          label={t('deliverables.newDue')}
          optionalLabel={t('optional')}
          error={errors.dueOn}
          className="sm:max-w-56"
        >
          <Input
            id="deliverable-new-due"
            type="date"
            value={dueOn}
            onChange={(event) => setDueOn(event.target.value)}
          />
        </Field>
        <Button type="button" variant="secondary" onClick={add} disabled={pending || !title.trim()}>
          {t('deliverables.add')}
        </Button>
      </div>

      {editing ? (
        <EditDeliverableDialog
          key={editing.id}
          traineeId={traineeId}
          enrolmentId={record.enrolmentId}
          item={editing}
          onClose={() => setEditing(null)}
        />
      ) : null}
      {reviewing ? (
        <ReviewDialog
          key={reviewing.id}
          traineeId={traineeId}
          enrolmentId={record.enrolmentId}
          item={reviewing}
          onClose={() => setReviewing(null)}
        />
      ) : null}
    </div>
  );
}

function EditDeliverableDialog({
  traineeId,
  enrolmentId,
  item,
  onClose,
}: {
  traineeId: string;
  enrolmentId: string;
  item: Deliverable;
  onClose: () => void;
}) {
  const t = useTranslations('AdminTrainees.internship');
  const [title, setTitle] = useState(item.title);
  const [dueOn, setDueOn] = useState(item.dueOn ?? '');
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = () =>
    startTransition(async () => {
      setErrors({});
      setError(null);
      const result = await updateDeliverableAction(traineeId, enrolmentId, item.id, {
        title,
        dueOn: dueOn || null,
      });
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
      title={t('deliverables.editTitle')}
      closeLabel={t('cancel')}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button type="button" onClick={submit} disabled={pending}>
            {t('save')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-lg">
        {error ? <Alert tone="error">{error}</Alert> : null}
        <Field
          id="deliverable-edit-title"
          label={t('deliverables.newTitle')}
          required
          error={errors.title}
        >
          <Input
            id="deliverable-edit-title"
            value={title}
            maxLength={DELIVERABLE_TITLE_MAX}
            onChange={(event) => setTitle(event.target.value)}
            aria-invalid={Boolean(errors.title)}
          />
        </Field>
        <Field
          id="deliverable-edit-due"
          label={t('deliverables.newDue')}
          optionalLabel={t('optional')}
          error={errors.dueOn}
        >
          <Input
            id="deliverable-edit-due"
            type="date"
            value={dueOn}
            onChange={(event) => setDueOn(event.target.value)}
          />
        </Field>
      </div>
    </Dialog>
  );
}

function ReviewDialog({
  traineeId,
  enrolmentId,
  item,
  onClose,
}: {
  traineeId: string;
  enrolmentId: string;
  item: Deliverable;
  onClose: () => void;
}) {
  const t = useTranslations('AdminTrainees.internship');
  const [comment, setComment] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const decide = (decision: DeliverableReview) =>
    startTransition(async () => {
      setErrors({});
      setError(null);
      const result = await reviewDeliverableAction(traineeId, enrolmentId, item.id, {
        decision,
        comment,
      });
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
      title={t('deliverables.reviewTitle', { title: item.title })}
      closeLabel={t('cancel')}
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            onClick={() => decide(DeliverableReview.CHANGES_REQUESTED)}
            disabled={pending}
          >
            {t('deliverables.requestChanges')}
          </Button>
          <Button
            type="button"
            onClick={() => decide(DeliverableReview.APPROVED)}
            disabled={pending}
          >
            {t('deliverables.approve')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-lg">
        {error ? <Alert tone="error">{error}</Alert> : null}
        {item.submission ? (
          <a
            href={item.submission.fileUrl}
            target="_blank"
            rel="noopener"
            className="inline-flex items-center gap-xs self-start rounded-sm text-label text-primary hover:underline focus-ring"
          >
            <FileText className="size-4" strokeWidth={1.75} aria-hidden />
            {t('deliverables.openFile', { name: item.submission.fileName })}
          </a>
        ) : null}
        {item.submission?.note ? (
          <p className="text-body-sm text-on-surface-variant">
            {t('deliverables.note', { note: item.submission.note })}
          </p>
        ) : null}
        <Field
          id="deliverable-comment"
          label={t('deliverables.commentLabel')}
          helper={t('deliverables.commentHelp')}
          error={errors.comment}
        >
          <Textarea
            id="deliverable-comment"
            value={comment}
            rows={3}
            maxLength={DELIVERABLE_COMMENT_MAX}
            onChange={(event) => setComment(event.target.value)}
            aria-invalid={Boolean(errors.comment)}
          />
        </Field>
      </div>
    </Dialog>
  );
}
