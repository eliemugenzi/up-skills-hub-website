import {
  ADMIN_DISPUTES_TABS,
  ADMIN_REVIEWS_TABS,
  AdminDisputesTab,
  AdminReviewsTab,
  DISPUTE_REASONS,
  type DisputeReason,
  DisputeStatus,
} from '@up-skills-hub/shared';
import { type BadgeTone } from '@/components/ui/badge';
import { fromUrlValue, toUrlValue } from '@/lib/url-enum';

export const DISPUTE_STATUS_TONES: Record<DisputeStatus, BadgeTone> = {
  [DisputeStatus.OPEN]: 'error',
  [DisputeStatus.RESOLVED]: 'success',
};

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const pageFrom = (value: string | string[] | undefined) => {
  const page = Number(one(value));
  return Number.isInteger(page) && page > 1 && page <= 10_000 ? page : 1;
};

/** The AD14 disputes list, as read from (and written to) the URL. */
export type DisputesView = { tab: AdminDisputesTab; reason: DisputeReason | null; page: number };

export function disputesViewFrom(
  params: Record<string, string | string[] | undefined>,
): DisputesView {
  return {
    tab: fromUrlValue(ADMIN_DISPUTES_TABS, one(params.tab)) ?? AdminDisputesTab.ALL,
    reason: fromUrlValue(DISPUTE_REASONS, one(params.reason)) ?? null,
    page: pageFrom(params.page),
  };
}

/** /admin/disputes with the view in kebab-case search params (CLAUDE.md URL rule). */
export function disputesHref(view: DisputesView): string {
  const params = new URLSearchParams();
  if (view.tab !== AdminDisputesTab.ALL) params.set('tab', toUrlValue(view.tab));
  if (view.reason) params.set('reason', toUrlValue(view.reason));
  if (view.page > 1) params.set('page', String(view.page));
  const query = params.toString();
  return `/admin/disputes${query ? `?${query}` : ''}`;
}

export type ReviewsView = { tab: AdminReviewsTab; page: number };

export function reviewsViewFrom(
  params: Record<string, string | string[] | undefined>,
): ReviewsView {
  return {
    tab: fromUrlValue(ADMIN_REVIEWS_TABS, one(params.tab)) ?? AdminReviewsTab.ALL,
    page: pageFrom(params.page),
  };
}

export function reviewsHref(view: ReviewsView): string {
  const params = new URLSearchParams();
  if (view.tab !== AdminReviewsTab.ALL) params.set('tab', toUrlValue(view.tab));
  if (view.page > 1) params.set('page', String(view.page));
  const query = params.toString();
  return `/admin/disputes/reviews${query ? `?${query}` : ''}`;
}
