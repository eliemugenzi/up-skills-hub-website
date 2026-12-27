import { DisputeStatus, type TaskDispute } from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/alert';

/** Where a task's latest dispute stands, for both sides (E5, T3, messages). */
export function DisputeNote({ dispute }: { dispute: TaskDispute }) {
  const t = useTranslations('Disputes');
  if (dispute.status === DisputeStatus.OPEN) {
    // A standing status, not an error: no alert role announcing it on every visit.
    return <Alert tone="info">{t('status.OPEN', { reference: dispute.reference })}</Alert>;
  }
  return (
    <Alert tone="info">
      <span className="flex flex-col gap-xs">
        <span>
          {t('status.RESOLVED', {
            reference: dispute.reference,
            outcome: t(`outcomes.${dispute.outcome ?? 'WITHDRAWN'}`),
          })}
        </span>
        {dispute.resolutionNote ? (
          <span>{t('noteFrom', { note: dispute.resolutionNote })}</span>
        ) : null}
      </span>
    </Alert>
  );
}
