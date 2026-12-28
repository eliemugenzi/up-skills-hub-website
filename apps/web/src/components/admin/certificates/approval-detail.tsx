'use client';

import {
  AdminDecision,
  type CertificateRequest,
  formatDate,
  kigaliToday,
} from '@up-skills-hub/shared';
import { CircleCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { requestDecisionAction } from '@/app/admin/certificates/actions';
import { RequestDetails } from '@/components/certificate-requests/request-details';
import { ReturnDialog } from '@/components/trainer/decision-panel';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { CertificateFields, type CertificateFieldValues } from './certificate-fields';
import { CertificatePreview } from './certificate-preview';

type Returning = typeof AdminDecision.REQUEST_CHANGES | typeof AdminDecision.REJECT;

/**
 * AD15 Approval queue detail (FR-CRT-13, FR-CRT-14): the live print preview,
 * the printed fields (corrections are logged), the trainer's decision and
 * note, what the person sent, then Approve and issue / Request changes /
 * Reject. A request whose program has no trainer is reviewed here directly
 * (FR-CRT-15).
 */
export function ApprovalDetail({ request }: { request: CertificateRequest }) {
  const t = useTranslations('AdminCertificates.queue');
  const router = useRouter();
  const toast = useToast();
  const [values, setValues] = useState<CertificateFieldValues>({
    recipientName: request.recipientName,
    programLabel: request.programLabel,
    startDate: request.startDate,
    endDate: request.endDate,
    issueDate: kigaliToday(),
  });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Returning | null>(null);
  const [pending, startTransition] = useTransition();
  const approval = request.history.findLast((event) => event.action === 'TRAINER_APPROVED');

  const decide = (decision: AdminDecision, note = '') =>
    startTransition(async () => {
      setMessage(null);
      const result = await requestDecisionAction(request.id, {
        decision,
        note,
        ...(decision === AdminDecision.ISSUE ? values : {}),
      });
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        setMessage(result.fieldErrors?.note ?? result.message);
        return;
      }
      setDialog(null);
      toast(
        decision === AdminDecision.ISSUE
          ? t('issued', { name: values.recipientName })
          : decision === AdminDecision.REJECT
            ? t('rejected')
            : t('returned'),
      );
      router.replace('/admin/certificates?tab=queue');
      router.refresh();
    });

  return (
    <div className="flex min-w-0 flex-col gap-xl">
      <section className="flex flex-col gap-md rounded-lg border border-outline bg-surface p-lg">
        <CertificatePreview input={{ enrolmentId: request.enrolmentId, ...values }} />
      </section>

      <section
        aria-labelledby="queue-fields"
        className="flex flex-col gap-lg rounded-lg border border-outline bg-surface p-lg sm:p-xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-md">
          <h2 id="queue-fields" className="text-h4 text-on-surface">
            {t('fields')}
          </h2>
          <span className="text-caption text-on-surface-variant">{t('logged')}</span>
        </div>
        <CertificateFields prefix="queue" values={values} errors={errors} onChange={setValues} />
      </section>

      <section className="flex flex-col gap-lg rounded-lg border border-outline bg-surface p-lg sm:p-xl">
        {approval ? (
          <div className="flex flex-col gap-xs rounded-md border border-success bg-success-container p-md">
            <p className="flex items-center gap-xs text-label text-success">
              <CircleCheck className="size-4" strokeWidth={1.75} aria-hidden />
              {t('trainerNote', { name: approval.actorName ?? t('trainer') })}
            </p>
            <p className="text-body-sm break-words whitespace-pre-line text-on-surface">
              {approval.note || t('noNote')}
            </p>
            <p className="text-caption text-on-surface-variant">{formatDate(approval.at)}</p>
          </div>
        ) : (
          <Alert tone="info">
            {request.trainer
              ? t('awaitingTrainer', { name: request.trainer.name })
              : t('noTrainer')}
          </Alert>
        )}
        <h2 className="text-h4 text-on-surface">{t('details')}</h2>
        <RequestDetails request={request} />
        {message && !dialog ? <Alert tone="error">{message}</Alert> : null}
        <div className="flex flex-col-reverse gap-sm border-t border-outline pt-lg sm:flex-row sm:justify-end">
          <Button
            variant="ghost"
            className="text-error hover:bg-error-container"
            onClick={() => setDialog(AdminDecision.REJECT)}
            disabled={pending}
          >
            {t('reject')}
          </Button>
          <Button
            variant="secondary"
            onClick={() => setDialog(AdminDecision.REQUEST_CHANGES)}
            disabled={pending}
          >
            {t('requestChanges')}
          </Button>
          <Button
            onClick={() => decide(AdminDecision.ISSUE)}
            disabled={pending}
            aria-busy={pending && !dialog ? true : undefined}
          >
            <CircleCheck className="size-5" strokeWidth={1.75} aria-hidden />
            {pending && !dialog ? t('issuing') : t('issue')}
          </Button>
        </div>
      </section>
      {dialog ? (
        <ReturnDialog
          decision={dialog}
          personName={request.fullName}
          pending={pending}
          message={message}
          onClose={() => {
            setDialog(null);
            setMessage(null);
          }}
          onConfirm={(note) => decide(dialog, note)}
        />
      ) : null}
    </div>
  );
}
