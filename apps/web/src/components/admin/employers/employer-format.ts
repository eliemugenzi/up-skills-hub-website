import { EmployerAccountStatus, type EmployerType } from '@up-skills-hub/shared';
import { type badgeVariants } from '@/components/ui/badge';
import { fromUrlValue, toUrlValue } from '@/lib/url-enum';

type BadgeTone = NonNullable<Parameters<typeof badgeVariants>[0]>['tone'];

export const EMPLOYER_STATUSES = Object.values(EmployerAccountStatus);

export const EMPLOYER_STATUS_TONES: Record<EmployerAccountStatus, BadgeTone> = {
  PENDING: 'warning',
  APPROVED: 'success',
  REJECTED: 'error',
  DEACTIVATED: 'neutral',
};

export const EMPLOYER_TYPE_TONES: Record<EmployerType, BadgeTone> = {
  COMPANY: 'info',
  INDIVIDUAL: 'success',
};

/** Everything that sets the AD3 list, as read from (and written to) the URL. */
export type EmployersView = { status: EmployerAccountStatus; q: string; page: number };

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export function employersViewFrom(
  params: Record<string, string | string[] | undefined>,
): EmployersView {
  const status = fromUrlValue(EMPLOYER_STATUSES, one(params.status));
  const page = Number(one(params.page));
  return {
    status: status ?? EmployerAccountStatus.PENDING,
    q: (one(params.q) ?? '').trim().slice(0, 100),
    page: Number.isInteger(page) && page > 1 && page <= 10_000 ? page : 1,
  };
}

/** /admin/employers with the view in kebab-case search params (CLAUDE.md URL rule). */
export function employersHref(view: EmployersView): string {
  const params = new URLSearchParams();
  if (view.status !== EmployerAccountStatus.PENDING) params.set('status', toUrlValue(view.status));
  if (view.q) params.set('q', view.q);
  if (view.page > 1) params.set('page', String(view.page));
  const query = params.toString();
  return `/admin/employers${query ? `?${query}` : ''}`;
}
