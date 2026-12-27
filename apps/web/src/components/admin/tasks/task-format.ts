import { TaskReviewTab, TaskStatus } from '@up-skills-hub/shared';
import { type BadgeTone } from '@/components/ui/badge';
import { fromUrlValue, toUrlValue } from '@/lib/url-enum';

export const TASK_REVIEW_TABS = Object.values(TaskReviewTab);

export const TASK_STATUS_TONES: Record<TaskStatus, BadgeTone> = {
  PENDING_PAYMENT: 'neutral',
  PENDING_APPROVAL: 'warning',
  OPEN: 'success',
  IN_PROGRESS: 'info',
  COMPLETED: 'success',
  REJECTED: 'error',
  CANCELLED: 'neutral',
  EXPIRED: 'neutral',
  DISPUTED: 'error',
};

/** Everything that sets the AD4 list, as read from (and written to) the URL. */
export type TasksView = { tab: TaskReviewTab; q: string; page: number };

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export function tasksViewFrom(params: Record<string, string | string[] | undefined>): TasksView {
  const tab = fromUrlValue(TASK_REVIEW_TABS, one(params.tab));
  const page = Number(one(params.page));
  return {
    tab: tab ?? TaskReviewTab.PENDING,
    q: (one(params.q) ?? '').trim().slice(0, 100),
    page: Number.isInteger(page) && page > 1 && page <= 10_000 ? page : 1,
  };
}

/** /admin/tasks with the view in kebab-case search params (CLAUDE.md URL rule). */
export function tasksHref(view: TasksView): string {
  const params = new URLSearchParams();
  if (view.tab !== TaskReviewTab.PENDING) params.set('tab', toUrlValue(view.tab));
  if (view.q) params.set('q', view.q);
  if (view.page > 1) params.set('page', String(view.page));
  const query = params.toString();
  return `/admin/tasks${query ? `?${query}` : ''}`;
}

/** True while an admin still has to decide. */
export const awaitingReview = (status: TaskStatus) => status === TaskStatus.PENDING_APPROVAL;
