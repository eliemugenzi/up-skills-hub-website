import {
  APPLICANT_SORTS,
  APPLICANTS_TABS,
  ApplicantSort,
  ApplicantsTab,
  type ApplicationStatus,
} from '@up-skills-hub/shared';
import { type BadgeTone } from '@/components/ui/badge';
import { fromUrlValue, toUrlValue } from '@/lib/url-enum';

/** What sets the E3 view, as read from (and written to) the URL. */
export type ApplicantsView = { tab: ApplicantsTab; sort: ApplicantSort; selected: string | null };

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function applicantsViewFrom(
  params: Record<string, string | string[] | undefined>,
): ApplicantsView {
  const selected = one(params.a);
  return {
    tab: fromUrlValue(APPLICANTS_TABS, one(params.tab)) ?? ApplicantsTab.ALL,
    sort: fromUrlValue(APPLICANT_SORTS, one(params.sort)) ?? ApplicantSort.RATING,
    selected: selected && UUID.test(selected) ? selected : null,
  };
}

/** /employer/jobs/[id]/applicants with the view in kebab-case search params. */
export function applicantsHref(taskId: string, view: ApplicantsView): string {
  const params = new URLSearchParams();
  if (view.tab !== ApplicantsTab.ALL) params.set('tab', toUrlValue(view.tab));
  if (view.sort !== ApplicantSort.RATING) params.set('sort', toUrlValue(view.sort));
  if (view.selected) params.set('a', view.selected);
  const query = params.toString();
  return `/employer/jobs/${taskId}/applicants${query ? `?${query}` : ''}`;
}

/** Badges for decided applications; pending and shortlisted ones show none. */
export const APPLICATION_TONES: Partial<Record<ApplicationStatus, BadgeTone>> = {
  SELECTED: 'success',
  NOT_SELECTED: 'neutral',
  DECLINED: 'neutral',
};
