import 'server-only';
import {
  type InboxCounts,
  type InboxItemDetail,
  type InboxKind,
  type InboxListResponse,
  type InboxStatus,
} from '@up-skills-hub/shared';
import { serverApi } from '@/lib/api/server';

/**
 * AD10 Inbox (FR-ADM-07), read from the API with the signed-in admin's
 * cookies. The API checks the role on every call.
 */
export async function listInbox(query: {
  kind: InboxKind;
  status?: InboxStatus;
  q?: string;
  page?: number;
}): Promise<InboxListResponse> {
  const { data, error } = await (await serverApi()).GET('/api/admin/inbox', { params: { query } });
  if (!data) throw new Error(`Could not load the inbox: ${JSON.stringify(error)}`);
  return data;
}

/** One item, or null when it does not exist (a stale link). */
export async function getInboxItem(id: string): Promise<InboxItemDetail | null> {
  const { data, response, error } = await (
    await serverApi()
  ).GET('/api/admin/inbox/{id}', { params: { path: { id } } });
  if (data) return data.item;
  if (response.status === 404 || response.status === 400) return null;
  throw new Error(`Could not load the inbox item: ${JSON.stringify(error)}`);
}

/** New items per kind for the sidebar; zero when the API cannot be reached. */
export async function getInboxCounts(): Promise<InboxCounts | null> {
  try {
    const { data } = await (await serverApi()).GET('/api/admin/inbox/counts');
    return data?.counts ?? null;
  } catch {
    return null;
  }
}
