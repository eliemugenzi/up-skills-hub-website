import 'server-only';
import {
  type ContactMessageInput,
  type CourseApplicationInput,
  type InternshipApplicationInput,
  type ServiceRequestInput,
} from '@up-skills-hub/shared';

/*
 * Lead submissions (FR-CRD-05, FR-INT-03, FR-SRV-02, FR-CNT-02). Server
 * actions validate input with the shared schemas, then call these.
 *
 * TODO(FR-ADM-07): send each lead to the API (which stores it, emails a
 * confirmation and notifies the Admin). Until then nothing is stored or
 * emailed: the functions only simulate a successful submission.
 */

export type LeadResult = { ok: true } | { ok: false; message: string };

async function simulateSubmission(): Promise<LeadResult> {
  await new Promise((resolve) => setTimeout(resolve, 300));
  return { ok: true };
}

export async function submitCourseApplication(
  _input: CourseApplicationInput,
  _files: { paymentProof: File | null },
): Promise<LeadResult> {
  return simulateSubmission();
}

export async function submitInternshipApplication(
  _input: InternshipApplicationInput,
  _files: { cv: File; letter: File | null },
): Promise<LeadResult> {
  return simulateSubmission();
}

export async function submitServiceRequest(_input: ServiceRequestInput): Promise<LeadResult> {
  return simulateSubmission();
}

export async function submitContactMessage(_input: ContactMessageInput): Promise<LeadResult> {
  return simulateSubmission();
}
