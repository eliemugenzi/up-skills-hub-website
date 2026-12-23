'use server';

import { HONEYPOT_FIELD, serviceRequestSchema } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { type LeadResult, submitServiceRequest } from '@/lib/data/leads';

/**
 * FR-SRV-02: sends a service request. The input is checked again with the
 * shared schema; a filled honeypot is accepted silently and dropped.
 */
export async function requestService(input: Record<string, unknown>): Promise<LeadResult> {
  const honeypot = input[HONEYPOT_FIELD];
  if (typeof honeypot === 'string' && honeypot.trim() !== '') return { ok: true };

  const parsed = serviceRequestSchema.safeParse(input);
  if (!parsed.success) {
    const t = await getTranslations('ServiceRequest.errors');
    return { ok: false, message: t('invalid') };
  }
  try {
    return await submitServiceRequest(parsed.data);
  } catch (cause) {
    console.error('Service request could not be sent.', cause);
    const common = await getTranslations('Common');
    return { ok: false, message: common('formError') };
  }
}
