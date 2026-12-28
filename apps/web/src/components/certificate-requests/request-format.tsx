import {
  type CertificateRequestStatus,
  REQUEST_OVERDUE_WORKING_DAYS,
  workingDaysBetween,
} from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';
import { Badge, type BadgeTone } from '@/components/ui/badge';

export const REQUEST_STATUS_TONES: Record<CertificateRequestStatus, BadgeTone> = {
  PENDING_REVIEW: 'warning',
  CHANGES_REQUESTED: 'warning',
  PENDING_APPROVAL: 'info',
  REJECTED: 'error',
  CANCELLED: 'neutral',
  ISSUED: 'success',
};

/** Requests that are still open: the person can cancel, staff can still act. */
export const EDITABLE_STATUSES: CertificateRequestStatus[] = [
  'PENDING_REVIEW',
  'CHANGES_REQUESTED',
];
export const OPEN_STATUSES: CertificateRequestStatus[] = [
  'PENDING_REVIEW',
  'CHANGES_REQUESTED',
  'PENDING_APPROVAL',
];

/** FR-CRT-17: working days waited, and whether that is over the limit. */
export function waited(since: string, now = new Date()) {
  const days = workingDaysBetween(new Date(since), now);
  return { days, overdue: days > REQUEST_OVERDUE_WORKING_DAYS };
}

export function RequestStatusBadge({ status }: { status: CertificateRequestStatus }) {
  const t = useTranslations('CertificateRequests.statuses');
  return <Badge tone={REQUEST_STATUS_TONES[status]}>{t(status)}</Badge>;
}

/** The large status pill on the request page, in the status's colour. */
export const REQUEST_PILL_CLASSES: Record<CertificateRequestStatus, string> = {
  PENDING_REVIEW: 'bg-warning-container text-warning',
  CHANGES_REQUESTED: 'bg-warning-container text-warning',
  PENDING_APPROVAL: 'bg-info-container text-info',
  REJECTED: 'bg-error-container text-error',
  CANCELLED: 'bg-surface-alt text-on-surface-variant',
  ISSUED: 'bg-success-container text-success',
};
