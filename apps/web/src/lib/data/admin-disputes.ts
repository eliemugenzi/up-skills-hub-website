import 'server-only';
import {
  type AdminDisputeDetail,
  type AdminDisputesResponse,
  type AdminDisputesTab,
  type AdminReviewsResponse,
  type AdminReviewsTab,
  type DisputeReason,
  type ReportPeriod,
  type ReportsResponse,
} from '@up-skills-hub/shared';
import { serverApi } from '@/lib/api/server';

/*
 * AD14 Disputes and reviews (FR-ADM-06) and AD8 Reports (FR-ADM-09), read
 * with the signed-in admin's cookies. The API checks the role on every call.
 */

export async function listAdminDisputes(query: {
  tab?: AdminDisputesTab;
  reason?: DisputeReason;
  page?: number;
}): Promise<AdminDisputesResponse> {
  const { data, error } = await (
    await serverApi()
  ).GET('/api/admin/disputes', { params: { query } });
  if (!data) throw new Error(`Could not load disputes: ${JSON.stringify(error)}`);
  return data;
}

/** One dispute, or null when there is none with that id. */
export async function getAdminDispute(id: string): Promise<AdminDisputeDetail | null> {
  const { data, error, response } = await (
    await serverApi()
  ).GET('/api/admin/disputes/{id}', { params: { path: { id } } });
  if (response.status === 404 || response.status === 400) return null;
  if (!data) throw new Error(`Could not load the dispute: ${JSON.stringify(error)}`);
  return data.dispute;
}

/** The sidebar's count of open disputes (0 when the API cannot be reached). */
export async function getOpenDisputeCount(): Promise<number> {
  try {
    const { data } = await (await serverApi()).GET('/api/admin/disputes/open-count');
    return data?.open ?? 0;
  } catch {
    return 0;
  }
}

export async function listAdminReviews(query: {
  tab?: AdminReviewsTab;
  page?: number;
}): Promise<AdminReviewsResponse> {
  const { data, error } = await (
    await serverApi()
  ).GET('/api/admin/reviews', { params: { query } });
  if (!data) throw new Error(`Could not load reviews: ${JSON.stringify(error)}`);
  return data;
}

/** AD8, or null when the period in the URL is not valid. */
export async function getReports(query: {
  period?: ReportPeriod;
  from?: string;
  to?: string;
}): Promise<ReportsResponse | null> {
  const { data, error, response } = await (
    await serverApi()
  ).GET('/api/admin/reports', { params: { query } });
  if (response.status === 400) return null;
  if (!data) throw new Error(`Could not load reports: ${JSON.stringify(error)}`);
  return data;
}
