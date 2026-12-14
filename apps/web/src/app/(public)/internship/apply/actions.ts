'use server';

import { HONEYPOT_FIELD, internshipApplicationSchema } from '@up-skills-hub/shared';
import { type ApplicationActionResult } from '@/components/applications/action-result';
import { checkPdfUpload, looksLikePdf } from '@/components/applications/pdf-upload';
import { listCourses } from '@/lib/data/content';
import { submitInternshipApplication } from '@/lib/data/leads';

const TEXT_FIELDS = [
  'fullName',
  'phone',
  'email',
  'institution',
  'fieldOfStudy',
  'internshipType',
  'preferredTrack',
  'availableFrom',
  'availableTo',
] as const;

function asFile(value: FormDataEntryValue | null): File | null {
  return value instanceof File && value.size > 0 ? value : null;
}

/**
 * FR-INT-03: re-validates the internship application on the server. Text
 * fields go through the shared schema; the CV (required) and letter
 * (optional) must be real PDFs of at most 5 MB. Honeypot spam is dropped.
 */
export async function submitInternshipApplicationAction(
  formData: FormData,
): Promise<ApplicationActionResult> {
  const honeypot = formData.get(HONEYPOT_FIELD);
  if (typeof honeypot === 'string' && honeypot.trim() !== '') return { ok: true };

  const fields: Record<string, unknown> = { consent: formData.get('consent') === 'true' };
  for (const name of TEXT_FIELDS) {
    const value = formData.get(name);
    fields[name] = typeof value === 'string' ? value : undefined;
  }
  const parsed = internshipApplicationSchema.safeParse(fields);

  const cv = asFile(formData.get('cv'));
  const letter = asFile(formData.get('letter'));
  const files = {
    cv:
      checkPdfUpload(cv, { required: true }) ??
      (cv && !(await looksLikePdf(cv)) ? 'type' : undefined),
    letter:
      checkPdfUpload(letter, { required: false }) ??
      (letter && !(await looksLikePdf(letter)) ? 'type' : undefined),
  } as const;

  if (!parsed.success || files.cv || files.letter || !cv) {
    return {
      ok: false,
      reason: 'invalid',
      files: { cv: files.cv ?? undefined, letter: files.letter ?? undefined },
    };
  }

  const tracks = await listCourses();
  if (!tracks.some((course) => course.slug === parsed.data.preferredTrack)) {
    return { ok: false, reason: 'invalid' };
  }

  const result = await submitInternshipApplication(parsed.data, { cv, letter });
  return result.ok ? { ok: true } : { ok: false, reason: 'failed' };
}
