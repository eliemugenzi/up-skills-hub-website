'use server';

import { HONEYPOT_FIELD, registrationSchema } from '@up-skills-hub/shared';
import { type ApplicationActionResult } from '@/components/applications/action-result';
import { checkPaymentProof, looksLikePaymentProof } from '@/components/applications/payment-proof';
import { checkPdfUpload, looksLikePdf } from '@/components/applications/pdf-upload';
import { submitRegistration } from '@/lib/data/leads';

const TEXT_FIELDS = [
  'languageSlug',
  'languageMode',
  'fullName',
  'email',
  'phone',
  'gender',
  'country',
  'homeAddress',
  'institution',
  'fieldOfStudy',
  'internshipTrack',
  'educationLevel',
  'referralSource',
  'message',
] as const;
const BOOLEAN_FIELDS = ['academicInternship', 'hasLaptop', 'feeTerms', 'consent'] as const;

function asFile(value: FormDataEntryValue | null): File | null {
  return value instanceof File && value.size > 0 ? value : null;
}

/** The chosen programs and their modes arrive as one JSON field. */
function readPrograms(value: FormDataEntryValue | null): unknown {
  if (typeof value !== 'string' || value === '') return [];
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

/**
 * FR-CRD-05 and FR-INT-03 (one registration for trainees and interns):
 * drops spam caught by the honeypot, validates the registration again (never
 * trusting the browser), checks that the optional payment screenshot is a
 * real PNG, JPG or PDF and an intern's optional recommendation letter a real
 * PDF, each at most 5 MB, then sends it to the API, which checks every
 * program, language course and mode against the live catalogue and saves it.
 */
export async function submitRegistrationAction(
  formData: FormData,
): Promise<ApplicationActionResult> {
  const honeypot = formData.get(HONEYPOT_FIELD);
  // Bots fill the hidden field: pretend it worked and keep nothing.
  if (typeof honeypot === 'string' && honeypot.trim() !== '') return { ok: true };

  const fields: Record<string, unknown> = { programs: readPrograms(formData.get('programs')) };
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

  return submitRegistration(parsed.data, { paymentProof, recommendationLetter });
}
