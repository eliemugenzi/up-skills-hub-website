import 'server-only';
import {
  type AdminPaymentListResponse,
  type FeePaymentMethod,
  type PaymentStatus,
} from '@up-skills-hub/shared';
import { serverApi } from '@/lib/api/server';

/**
 * AD6 Payments (FR-ADM-05), read from the API with the signed-in admin's
 * cookies. The API checks the role on every call.
 */
export async function listAdminPayments(query: {
  status?: PaymentStatus;
  method?: FeePaymentMethod;
  from?: string;
  to?: string;
  page?: number;
}): Promise<AdminPaymentListResponse> {
  const { data, error } = await (
    await serverApi()
  ).GET('/api/admin/payments', {
    params: { query },
  });
  if (!data) throw new Error(`Could not load payments: ${JSON.stringify(error)}`);
  return data;
}
