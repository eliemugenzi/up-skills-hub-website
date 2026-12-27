'use server';

import { refundPaymentSchema } from '@up-skills-hub/shared';
import { z } from 'zod';
import { adminCall, invalidInput, notFoundResult } from '@/lib/admin/action-call';

/*
 * AD6 refunds (FR-ADM-05). The input is checked with the shared schema, then
 * the API checks the admin role and that the payment is refundable (paid,
 * task not live yet, SRD Q3) again, refunds it and writes the audit log.
 */

const idSchema = z.uuid();

export async function refundPaymentAction(id: string, input: unknown) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  const parsed = refundPaymentSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) =>
    api.POST('/api/admin/payments/{id}/refund', { params: { path: { id } }, body: parsed.data }),
  );
}
