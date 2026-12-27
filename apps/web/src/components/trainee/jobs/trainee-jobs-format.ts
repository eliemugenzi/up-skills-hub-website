import {
  TRAINEE_JOBS_TABS,
  type TraineeApplicationStatus,
  TraineeJobsTab,
} from '@up-skills-hub/shared';
import { type BadgeTone } from '@/components/ui/badge';
import { fromUrlValue, toUrlValue } from '@/lib/url-enum';

export type TraineeJobsView = { tab: TraineeJobsTab; page: number };

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export function traineeJobsViewFrom(
  params: Record<string, string | string[] | undefined>,
): TraineeJobsView {
  const page = Number(one(params.page));
  return {
    tab: fromUrlValue(TRAINEE_JOBS_TABS, one(params.tab)) ?? TraineeJobsTab.APPLIED,
    page: Number.isInteger(page) && page > 1 && page <= 10_000 ? page : 1,
  };
}

export function traineeJobsHref(view: TraineeJobsView): string {
  const params = new URLSearchParams();
  if (view.tab !== TraineeJobsTab.APPLIED) params.set('tab', toUrlValue(view.tab));
  if (view.page > 1) params.set('page', String(view.page));
  const query = params.toString();
  return `/trainee/jobs${query ? `?${query}` : ''}`;
}

/** Status colours from the T3 design; the label always says the status in words. */
export const TRAINEE_APPLICATION_TONES: Record<TraineeApplicationStatus, BadgeTone> = {
  PENDING: 'neutral',
  HIRED: 'success',
  NOT_SELECTED: 'neutral',
  WITHDRAWN: 'neutral',
  TASK_CANCELLED: 'error',
  TASK_CLOSED: 'neutral',
};
