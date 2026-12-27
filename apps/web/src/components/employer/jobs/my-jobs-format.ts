import { MY_JOBS_TABS, MyJobsTab, TaskStatus } from '@up-skills-hub/shared';
import { type BadgeTone } from '@/components/ui/badge';
import { fromUrlValue, toUrlValue } from '@/lib/url-enum';

/** Everything that sets the E2 list, as read from (and written to) the URL. */
export type MyJobsView = { tab: MyJobsTab; q: string; page: number };

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export function myJobsViewFrom(params: Record<string, string | string[] | undefined>): MyJobsView {
  const tab = fromUrlValue(MY_JOBS_TABS, one(params.tab));
  const page = Number(one(params.page));
  return {
    tab: tab ?? MyJobsTab.ALL,
    q: (one(params.q) ?? '').trim().slice(0, 100),
    page: Number.isInteger(page) && page > 1 && page <= 10_000 ? page : 1,
  };
}

/** /employer/jobs with the view in kebab-case search params (CLAUDE.md URL rule). */
export function myJobsHref(view: MyJobsView): string {
  const params = new URLSearchParams();
  if (view.tab !== MyJobsTab.ALL) params.set('tab', toUrlValue(view.tab));
  if (view.q) params.set('q', view.q);
  if (view.page > 1) params.set('page', String(view.page));
  const query = params.toString();
  return `/employer/jobs${query ? `?${query}` : ''}`;
}

/** Status colours as in the E2 design; the label always says the status in words. */
export const MY_JOB_STATUS_TONES: Record<TaskStatus, BadgeTone> = {
  PENDING_PAYMENT: 'neutral',
  PENDING_APPROVAL: 'neutral',
  OPEN: 'info',
  IN_PROGRESS: 'warning',
  COMPLETED: 'success',
  REJECTED: 'error',
  CANCELLED: 'neutral',
  EXPIRED: 'neutral',
  DISPUTED: 'error',
};

/**
 * Statuses that mean the task was approved and went live, so it has an
 * applicants page (E3). Cancelled tasks are left out: most never went live.
 */
export const WENT_LIVE: TaskStatus[] = [
  TaskStatus.OPEN,
  TaskStatus.IN_PROGRESS,
  TaskStatus.DISPUTED,
  TaskStatus.COMPLETED,
  TaskStatus.EXPIRED,
];
