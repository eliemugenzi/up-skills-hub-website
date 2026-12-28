import {
  CERTIFICATE_STATUSES,
  type CertificateListQuery,
  CertificateStatus,
  kigaliToday,
  MemberKind,
} from '@up-skills-hub/shared';
import { type BadgeTone } from '@/components/ui/badge';
import { fromUrlValue, toUrlValue } from '@/lib/url-enum';

export const CERTIFICATE_TABS = ['queue', 'all', 'trainers'] as const;
export type CertificateTab = (typeof CERTIFICATE_TABS)[number];

/** "Issued" filter: the last N days (the design's "Last 90 days"). */
export const PERIODS = ['30', '90', '365'] as const;
export type Period = (typeof PERIODS)[number];

export type CertificatesView = {
  tab: CertificateTab;
  q: string;
  program: string | null;
  kind: MemberKind | null;
  status: CertificateStatus | null;
  period: Period | null;
  page: number;
  /** Approval queue: the request open on the right. */
  request: string | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export const STATUS_TONES: Record<CertificateStatus, BadgeTone> = {
  [CertificateStatus.VALID]: 'success',
  [CertificateStatus.REVOKED]: 'error',
};

export function certificatesViewFrom(
  params: Record<string, string | string[] | undefined>,
): CertificatesView {
  const tab = one(params.tab);
  const program = one(params.program) ?? '';
  const period = one(params.period) as Period | undefined;
  const page = Number(one(params.page));
  const request = one(params.request) ?? '';
  return {
    tab: (CERTIFICATE_TABS as readonly string[]).includes(tab ?? '')
      ? (tab as CertificateTab)
      : 'all',
    q: (one(params.q) ?? '').trim().slice(0, 100),
    program: UUID.test(program) ? program : null,
    kind: fromUrlValue(Object.values(MemberKind), one(params.kind)),
    status: fromUrlValue(CERTIFICATE_STATUSES, one(params.status)),
    period: period && PERIODS.includes(period) ? period : null,
    page: Number.isInteger(page) && page > 1 && page <= 10_000 ? page : 1,
    request: UUID.test(request) ? request : null,
  };
}

/** The API query for a view; the period becomes a "from" date in Kigali. */
export function certificatesQuery(view: CertificatesView, now = new Date()): CertificateListQuery {
  const from = view.period
    ? kigaliToday(new Date(now.getTime() - Number(view.period) * 86_400_000))
    : undefined;
  return {
    q: view.q || undefined,
    program: view.program ?? undefined,
    kind: view.kind ?? undefined,
    status: view.status ?? undefined,
    from,
    page: view.page,
  };
}

/** Search params in the CLAUDE.md URL style (lower kebab-case enum values). */
function params(view: Partial<CertificatesView>): URLSearchParams {
  const search = new URLSearchParams();
  if (view.tab && view.tab !== 'all') search.set('tab', view.tab);
  if (view.q) search.set('q', view.q);
  if (view.program) search.set('program', view.program);
  if (view.kind) search.set('kind', toUrlValue(view.kind));
  if (view.status) search.set('status', toUrlValue(view.status));
  if (view.period) search.set('period', view.period);
  if (view.page && view.page > 1) search.set('page', String(view.page));
  if (view.request) search.set('request', view.request);
  return search;
}

export function certificatesHref(view: Partial<CertificatesView>): string {
  const query = params(view).toString();
  return `/admin/certificates${query ? `?${query}` : ''}`;
}

/** CSV or ZIP of the filtered list, through the web app's /api proxy (FR-CRT-32, FR-CRT-36). */
export function certificatesFileHref(
  file: 'export.csv' | 'download.zip',
  view: CertificatesView,
): string {
  const query = certificatesQuery(view);
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && key !== 'page') search.set(key, String(value));
  }
  const text = search.toString();
  return `/api/admin/certificates/${file}${text ? `?${text}` : ''}`;
}
