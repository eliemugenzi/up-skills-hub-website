import { FEE_PAYMENT_METHODS, type FeePaymentMethod, PaymentStatus } from '@up-skills-hub/shared';
import { type BadgeTone } from '@/components/ui/badge';
import { fromUrlValue, toUrlValue } from '@/lib/url-enum';

export const PAYMENT_STATUSES = Object.values(PaymentStatus);
export const PAYMENT_METHODS: readonly FeePaymentMethod[] = FEE_PAYMENT_METHODS;

export const PAYMENT_STATUS_TONES: Record<PaymentStatus, BadgeTone> = {
  PENDING: 'warning',
  PAID: 'success',
  FAILED: 'error',
  REFUNDED: 'neutral',
};

/** Everything that sets the AD6 list, as read from (and written to) the URL. */
export type PaymentsView = {
  status: PaymentStatus | null;
  method: FeePaymentMethod | null;
  from: string | null;
  to: string | null;
  page: number;
};

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const date = (value: string | undefined) =>
  value && DATE.test(value) && !Number.isNaN(Date.parse(value)) ? value : null;

export function paymentsViewFrom(
  params: Record<string, string | string[] | undefined>,
): PaymentsView {
  const page = Number(one(params.page));
  return {
    status: fromUrlValue(PAYMENT_STATUSES, one(params.status)) ?? null,
    method: fromUrlValue(PAYMENT_METHODS, one(params.method)) ?? null,
    from: date(one(params.from)),
    to: date(one(params.to)),
    page: Number.isInteger(page) && page > 1 && page <= 10_000 ? page : 1,
  };
}

/** The API query for a view (and the CSV export, without the page). */
export function paymentsQuery(view: PaymentsView) {
  return {
    status: view.status ?? undefined,
    method: view.method ?? undefined,
    from: view.from ?? undefined,
    to: view.to ?? undefined,
    page: view.page,
  };
}

/** /admin/payments with the view in kebab-case search params (CLAUDE.md URL rule). */
export function paymentsHref(view: PaymentsView): string {
  const params = new URLSearchParams();
  if (view.status) params.set('status', toUrlValue(view.status));
  if (view.method) params.set('method', toUrlValue(view.method));
  if (view.from) params.set('from', view.from);
  if (view.to) params.set('to', view.to);
  if (view.page > 1) params.set('page', String(view.page));
  const query = params.toString();
  return `/admin/payments${query ? `?${query}` : ''}`;
}

/** The API's export address: the same filters in the API's own (enum) form. */
export function paymentsExportHref(view: PaymentsView): string {
  const params = new URLSearchParams();
  if (view.status) params.set('status', view.status);
  if (view.method) params.set('method', view.method);
  if (view.from) params.set('from', view.from);
  if (view.to) params.set('to', view.to);
  const query = params.toString();
  return `/api/admin/payments/export${query ? `?${query}` : ''}`;
}
