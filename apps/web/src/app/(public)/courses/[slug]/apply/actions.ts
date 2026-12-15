'use server';

import { HONEYPOT_FIELD, courseApplicationSchema } from '@up-skills-hub/shared';
import { type ApplicationActionResult } from '@/components/applications/action-result';
import { checkPaymentProof, looksLikePaymentProof } from '@/components/applications/payment-proof';
import { listCourses } from '@/lib/data/content';
import { submitCourseApplication } from '@/lib/data/leads';

const TEXT_FIELDS = [
  'languageSlug',
  'mode',
  'fullName',
  'email',
  'phone',
  'gender',
  'country',
  'homeAddress',
  'institution',
  'fieldOfStudy',
  'educationLevel',
  'referralSource',
  'message',
] as const;
const BOOLEAN_FIELDS = ['academicInternship', 'hasLaptop', 'feeTerms', 'consent'] as const;

function asFile(value: FormDataEntryValue | null): File | null {
  return value instanceof File && value.size > 0 ? value : null;
}

/**
 * FR-CRD-05 (revised P4 registration): validates the registration again on
 * the server (never trusting the browser), drops spam caught by the
 * honeypot, checks that every chosen program and language course exists,
 * and that the optional payment screenshot is a real PNG, JPG or PDF of at
 * most 5 MB.
 */
export async function submitCourseApplicationAction(
  formData: FormData,
): Promise<ApplicationActionResult> {
  const honeypot = formData.get(HONEYPOT_FIELD);
  // Bots fill the hidden field: pretend it worked and keep nothing.
  if (typeof honeypot === 'string' && honeypot.trim() !== '') return { ok: true };

  const fields: Record<string, unknown> = {
    programSlugs: formData.getAll('programSlugs').filter((v) => typeof v === 'string'),
  };
  for (const name of TEXT_FIELDS) {
    const value = formData.get(name);
    fields[name] = typeof value === 'string' && value !== '' ? value : undefined;
  }
  for (const name of BOOLEAN_FIELDS) fields[name] = formData.get(name) === 'true';
  const parsed = courseApplicationSchema.safeParse(fields);

  const paymentProof = asFile(formData.get('paymentProof'));
  const proofProblem =
    checkPaymentProof(paymentProof) ??
    (paymentProof && !(await looksLikePaymentProof(paymentProof)) ? 'type' : null);

  if (!parsed.success || proofProblem) {
    return {
      ok: false,
      reason: 'invalid',
      files: proofProblem ? { paymentProof: proofProblem } : undefined,
    };
  }

  const courses = await listCourses();
  const isLanguage = (slug: string) =>
    courses.some((c) => c.slug === slug && c.category === 'languages-exams');
  const isProgram = (slug: string) =>
    courses.some((c) => c.slug === slug && c.category !== 'languages-exams');
  const { programSlugs, languageSlug } = parsed.data;
  if (!programSlugs.every(isProgram) || (languageSlug && !isLanguage(languageSlug))) {
    return { ok: false, reason: 'invalid' };
  }

  const result = await submitCourseApplication(parsed.data, { paymentProof });
  return result.ok ? { ok: true } : { ok: false, reason: 'failed' };
}
