'use server';

import { HONEYPOT_FIELD, courseApplicationSchema } from '@up-skills-hub/shared';
import { type ApplicationActionResult } from '@/components/applications/action-result';
import { getCourse } from '@/lib/data/content';
import { submitCourseApplication } from '@/lib/data/leads';

/**
 * FR-CRD-05: validates the course application again on the server (never
 * trusting the browser), drops spam caught by the honeypot, checks that the
 * course exists and offers the chosen mode, then sends the lead on.
 */
export async function submitCourseApplicationAction(
  raw: unknown,
): Promise<ApplicationActionResult> {
  if (typeof raw === 'object' && raw !== null) {
    const honeypot = (raw as Record<string, unknown>)[HONEYPOT_FIELD];
    // Bots fill the hidden field: pretend it worked and keep nothing.
    if (typeof honeypot === 'string' && honeypot.trim() !== '') return { ok: true };
  }

  const parsed = courseApplicationSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: 'invalid' };

  const course = await getCourse(parsed.data.courseSlug);
  if (!course || !course.modes.includes(parsed.data.mode)) return { ok: false, reason: 'invalid' };

  const result = await submitCourseApplication(parsed.data);
  return result.ok ? { ok: true } : { ok: false, reason: 'failed' };
}
