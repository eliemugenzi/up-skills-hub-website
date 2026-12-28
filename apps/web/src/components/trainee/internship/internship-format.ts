import { DeliverableStatus } from '@up-skills-hub/shared';
import { type BadgeTone } from '@/components/ui/badge';

export const DELIVERABLE_TONES: Record<DeliverableStatus, BadgeTone> = {
  [DeliverableStatus.PENDING]: 'neutral',
  [DeliverableStatus.SUBMITTED]: 'info',
  [DeliverableStatus.APPROVED]: 'success',
  [DeliverableStatus.CHANGES_REQUESTED]: 'warning',
};

/** Deliverables the intern can still send work for. */
export const OPEN_DELIVERABLE = new Set<DeliverableStatus>([
  DeliverableStatus.PENDING,
  DeliverableStatus.SUBMITTED,
  DeliverableStatus.CHANGES_REQUESTED,
]);
