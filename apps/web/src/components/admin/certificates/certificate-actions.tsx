'use client';
import {
  type Certificate,
  type CertificateDetail,
  CERTIFICATE_REASON_MAX,
  CertificateStatus,
  formatDate,
} from '@up-skills-hub/shared';
import { Info, TriangleAlert } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState, useTransition } from 'react';
import {
  certificateStatusAction,
  editCertificateAction,
  getCertificateAction,
} from '@/app/admin/certificates/actions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { describedBy, Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { CertificateFields, type CertificateFieldValues } from './certificate-fields';
import { CertificatePreview } from './certificate-preview';

type Open = 'edit' | 'revoke' | 'restore' | null;

/**
 * A row's actions (FR-CRT-34..36): view the stored PDF, edit with a reason
 * (new PDF version, same number), revoke or restore with a reason.
 */
export function CertificateActions({ certificate }: { certificate: Certificate }) {
  const t = useTranslations('AdminCertificates.row');
  const [open, setOpen] = useState<Open>(null);
  const names = { number: certificate.number, name: certificate.recipientName };
  const valid = certificate.status === CertificateStatus.VALID;

  return (
    <div className="flex flex-wrap justify-end gap-xs">
      <a
        href={`/api/admin/certificates/${certificate.id}/pdf`}
        target="_blank"
        rel="noopener"
        aria-label={t('viewLabel', names)}
        className="inline-flex min-h-11 items-center rounded-md px-md text-label text-primary hover:bg-primary-container focus-ring"
      >
        {t('view')}
      </a>
      <Button
        type="button"
        variant="ghost"
        aria-label={t('editLabel', names)}
        onClick={() => setOpen('edit')}
      >
        {t('edit')}
      </Button>
      {valid ? (
        <Button
          type="button"
          variant="ghost"
          aria-label={t('revokeLabel', names)}
          className="text-error hover:bg-error-container"
          onClick={() => setOpen('revoke')}
        >
          {t('revoke')}
        </Button>
      ) : (
        <Button
          type="button"
          variant="ghost"
          aria-label={t('restoreLabel', names)}
          onClick={() => setOpen('restore')}
        >
          {t('restore')}
        </Button>
      )}
      {open === 'edit' ? (
        <EditCertificate certificate={certificate} onClose={() => setOpen(null)} />
      ) : null}
      {open === 'revoke' || open === 'restore' ? (
        <StatusDialog certificate={certificate} action={open} onClose={() => setOpen(null)} />
      ) : null}
    </div>
  );
}

function EditCertificate({
  certificate,
  onClose,
}: {
  certificate: Certificate;
  onClose: () => void;
}) {
  const t = useTranslations('AdminCertificates.editForm');
  const f = useTranslations('AdminCertificates.generateForm');
  const router = useRouter();
  const toast = useToast();
  const [values, setValues] = useState<CertificateFieldValues>({
    recipientName: certificate.recipientName,
    programLabel: certificate.programLabel,
    startDate: certificate.startDate,
    endDate: certificate.endDate,
  });
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [detail, setDetail] = useState<CertificateDetail | 'loading' | 'failed'>('loading');
  const [pending, startTransition] = useTransition();

  // The history loads when the drawer opens.
  useEffect(() => {
    let cancelled = false;
    void getCertificateAction(certificate.id).then((result) => {
      if (!cancelled) setDetail(result.ok ? result.data : 'failed');
    });
    return () => {
      cancelled = true;
    };
  }, [certificate.id]);

  const submit = () => {
    setMessage(null);
    startTransition(async () => {
      const result = await editCertificateAction(certificate.id, { ...values, reason });
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        setMessage(result.message);
        return;
      }
      toast(t('saved', { number: certificate.number }));
      onClose();
      router.refresh();
    });
  };

  return (
    <Dialog
      open
      onClose={onClose}
      variant="side"
      title={
        <span className="flex flex-col">
          {t('title')}
          <span className="font-mono text-caption font-normal text-on-surface-variant">
            {certificate.number}
          </span>
        </span>
      }
      closeLabel={f('cancel')}
      footer={
        <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" onClick={onClose}>
            {f('cancel')}
          </Button>
          <Button type="button" onClick={submit} disabled={pending}>
            {pending ? t('submitting') : t('submit')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-lg">
        <p className="flex items-start gap-sm rounded-md bg-info-container p-md text-body-sm text-info">
          <Info className="mt-px size-5 shrink-0" strokeWidth={1.75} aria-hidden />
          {t('info')}
        </p>
        {message ? <Alert tone="error">{message}</Alert> : null}
        <CertificateFields prefix="edit" values={values} errors={errors} onChange={setValues} />
        <ReasonField
          id="edit-reason"
          label={t('reason')}
          placeholder={t('reasonPlaceholder')}
          value={reason}
          error={errors.reason}
          onChange={setReason}
        />
        <CertificatePreview
          input={{ certificateId: certificate.id, ...values, issueDate: certificate.issueDate }}
        />
        <History detail={detail} />
      </div>
    </Dialog>
  );
}

function History({ detail }: { detail: CertificateDetail | 'loading' | 'failed' }) {
  const t = useTranslations('AdminCertificates.editForm');
  return (
    <section
      aria-labelledby="certificate-history"
      className="flex flex-col gap-sm border-t border-outline pt-lg"
    >
      <h3 id="certificate-history" className="text-overline text-on-surface-variant uppercase">
        {t('history')}
      </h3>
      {detail === 'loading' ? (
        <p className="text-body-sm text-on-surface-variant">{t('loading')}</p>
      ) : detail === 'failed' ? (
        <p className="text-body-sm text-error">{t('loadFailed')}</p>
      ) : (
        <ol className="flex flex-col gap-sm">
          {detail.history.map((entry, index) => (
            <li
              key={entry.id}
              className={
                index === 0
                  ? 'rounded-md border border-outline bg-surface-alt p-md'
                  : 'rounded-md border border-outline p-md'
              }
            >
              <div className="flex flex-wrap items-baseline justify-between gap-sm">
                <span className="text-label text-on-surface">
                  {t(`events.${entry.event}`, { version: entry.version ?? 0 })}
                  {index === 0 ? ` · ${t('current')}` : null}
                </span>
                <span className="text-caption text-on-surface-variant">
                  {entry.by
                    ? t('byAt', { date: formatDate(entry.at), name: entry.by.name })
                    : t('byAtSystem', { date: formatDate(entry.at) })}
                </span>
              </div>
              {Object.entries(entry.changes).map(([field, change]) => (
                <p key={field} className="mt-xs text-caption text-on-surface-variant">
                  {t('changed', {
                    field: t.has(`fields.${field}`) ? t(`fields.${field}`) : field,
                    from: change.from,
                    to: change.to,
                  })}
                </p>
              ))}
              {entry.reason ? (
                <p className="mt-xs text-caption text-on-surface-variant">{entry.reason}</p>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function StatusDialog({
  certificate,
  action,
  onClose,
}: {
  certificate: Certificate;
  action: 'revoke' | 'restore';
  onClose: () => void;
}) {
  const t = useTranslations(
    action === 'revoke' ? 'AdminCertificates.revokeDialog' : 'AdminCertificates.restoreDialog',
  );
  const common = useTranslations('AdminCertificates.revokeDialog');
  const router = useRouter();
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = () => {
    setMessage(null);
    startTransition(async () => {
      const result = await certificateStatusAction(certificate.id, action, { reason });
      if (!result.ok) {
        setError(result.fieldErrors?.reason);
        if (!result.fieldErrors?.reason) setMessage(result.message);
        return;
      }
      toast(t('done', { number: certificate.number }));
      onClose();
      router.refresh();
    });
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={t('title', { number: certificate.number })}
      closeLabel={common('cancel')}
      footer={
        <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" onClick={onClose}>
            {common('cancel')}
          </Button>
          <Button
            type="button"
            variant={action === 'revoke' ? 'destructive' : 'primary'}
            onClick={submit}
            disabled={pending}
          >
            {pending ? t('submitting') : t('submit')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-lg">
        {action === 'revoke' ? (
          <p className="flex items-start gap-sm rounded-md border border-error bg-error-container p-md text-body-sm text-error">
            <TriangleAlert className="mt-px size-5 shrink-0" strokeWidth={1.75} aria-hidden />
            {common('warning')}
          </p>
        ) : (
          <p className="text-body-md text-on-surface">{t('text')}</p>
        )}
        {message ? <Alert tone="error">{message}</Alert> : null}
        <ReasonField
          id={`${action}-reason`}
          label={t('reason')}
          placeholder={t('reasonPlaceholder')}
          value={reason}
          error={error}
          onChange={setReason}
        />
      </div>
    </Dialog>
  );
}

function ReasonField({
  id,
  label,
  placeholder,
  value,
  error,
  onChange,
}: {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  return (
    <Field id={id} label={label} error={error} required>
      <Textarea
        id={id}
        rows={3}
        value={value}
        maxLength={CERTIFICATE_REASON_MAX}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        aria-required
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, { error })}
      />
    </Field>
  );
}
