'use server';

import { contactMessageSchema, HONEYPOT_FIELD } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { type LeadResult, submitContactMessage } from '@/lib/data/leads';

/**
 * FR-CNT-02: re-validates the contact form on the server with the same shared
 * schema, silently accepts and drops spam (filled honeypot), then submits.
 */
export async function sendContactMessage(input: unknown): Promise<LeadResult> {
  const t = await getTranslations('Contact.form');
  const honeypot =
    typeof input === 'object' && input !== null
      ? (input as Record<string, unknown>)[HONEYPOT_FIELD]
      : undefined;
  if (typeof honeypot === 'string' && honeypot.trim() !== '') return { ok: true };

  const parsed = contactMessageSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: t('invalid') };

  try {
    return await submitContactMessage(parsed.data);
  } catch (cause) {
    console.error('Contact message could not be sent.', cause);
    const common = await getTranslations('Common');
    return { ok: false, message: common('formError') };
  }
}
