import { INBOX_STATUSES, InboxKind, InboxStatus, formatPhone } from '@up-skills-hub/shared';
import { type BadgeTone } from '@/components/ui/badge';
import { fromUrlValue, toUrlValue } from '@/lib/url-enum';

/** What sets the AD10 view; all of it lives in the URL. */
export type InboxView = {
  kind: InboxKind;
  status: InboxStatus | null;
  q: string;
  page: number;
};

export const INBOX_PATHS: Record<InboxKind, string> = {
  CONTACT: '/admin/inbox',
  SERVICE_REQUEST: '/admin/inbox/service-requests',
};

export const INBOX_STATUS_TONES: Record<InboxStatus, BadgeTone> = {
  NEW: 'warning',
  IN_PROGRESS: 'info',
  CLOSED: 'neutral',
};

export function inboxStatusFromUrl(value: string | undefined): InboxStatus | null {
  return fromUrlValue(INBOX_STATUSES, value) ?? null;
}

/** The URL of a view, optionally with one item open. Changing filters starts at page 1. */
export function inboxHref(view: InboxView, id?: string): string {
  const params = new URLSearchParams();
  if (view.status) params.set('status', toUrlValue(view.status));
  if (view.q) params.set('q', view.q);
  if (view.page > 1) params.set('page', String(view.page));
  if (id) params.set('id', id);
  const query = params.toString();
  return query ? `${INBOX_PATHS[view.kind]}?${query}` : INBOX_PATHS[view.kind];
}

/** Digits for tel: and wa.me links; Rwandan numbers without a code get +250. */
export function phoneLinks(phone: string): { tel: string; whatsapp: string } {
  const international = formatPhone(phone).replace(/[^\d+]/g, '');
  return {
    tel: international,
    whatsapp: `https://wa.me/${international.replace(/^\+/, '')}`,
  };
}

export { InboxKind, InboxStatus };
