'use server';

import { HONEYPOT_FIELD, registrationSchema } from '@up-skills-hub/shared';
import { type ApplicationActionResult } from '@/components/applications/action-result';
import { checkPaymentProof, looksLikePaymentProof } from '@/components/applications/payment-proof';
import { checkPdfUpload, looksLikePdf } from '@/components/applications/pdf-upload';
import { registrationChoices } from '@/components/applications/registration-choices';
import { listCourses } from '@/lib/data/content';
import { submitRegistration } from '@/lib/data/leads';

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
 * FR-CRD-05 and FR-INT-03 (one registration for trainees and interns):
 * validates the registration again on the server (never trusting the
 * browser), drops spam caught by the honeypot, checks that every chosen
 * program and language level or exam exists, that the optional payment
 * screenshot is a real PNG, JPG or PDF of at most 5 MB, and that an intern's
 * optional recommendation letter is a real PDF of at most 5 MB.
 */
export async function submitRegistrationAction(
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
  const parsed = registrationSchema.safeParse(fields);

  const paymentProof = asFile(formData.get('paymentProof'));
  const proofProblem =
    checkPaymentProof(paymentProof) ??
    (paymentProof && !(await looksLikePaymentProof(paymentProof)) ? 'type' : null);

  // The letter only counts for interns; anyone else's is ignored.
  const recommendationLetter =
    fields.academicInternship === true ? asFile(formData.get('recommendationLetter')) : null;
  const letterProblem =
    checkPdfUpload(recommendationLetter, { required: false }) ??
    (recommendationLetter && !(await looksLikePdf(recommendationLetter)) ? 'type' : null);

  if (!parsed.success || proofProblem || letterProblem) {
    const files = {
      ...(proofProblem ? { paymentProof: proofProblem } : {}),
      ...(letterProblem ? { recommendationLetter: letterProblem } : {}),
    };
    return {
      ok: false,
      reason: 'invalid',
      files: Object.keys(files).length ? files : undefined,
    };
  }

  const { programs, languages } = registrationChoices(await listCourses());
  const isProgram = (slug: string) => programs.some((program) => program.slug === slug);
  const isLanguage = (slug: string) => languages.some((language) => language.slug === slug);
  const { programSlugs, languageSlug } = parsed.data;
  if (!programSlugs.every(isProgram) || (languageSlug && !isLanguage(languageSlug))) {
    return { ok: false, reason: 'invalid' };
  }

  const result = await submitRegistration(parsed.data, { paymentProof, recommendationLetter });
  return result.ok ? { ok: true } : { ok: false, reason: 'failed' };
}
