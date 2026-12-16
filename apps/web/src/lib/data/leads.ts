import 'server-only';
import {
  type ContactMessageInput,
  type RegistrationInput,
  type ServiceRequestInput,
} from '@up-skills-hub/shared';

/*
 * Lead submissions: the registration for trainees and interns (FR-CRD-05,
 * FR-INT-03), service requests (FR-SRV-02) and contact messages (FR-CNT-02).
 * Server actions validate input with the shared schemas, then call these.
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

export async function submitRegistration(
  _input: RegistrationInput,
  _files: { paymentProof: File | null; recommendationLetter: File | null },
): Promise<LeadResult> {
  return simulateSubmission();
}

export async function submitServiceRequest(_input: ServiceRequestInput): Promise<LeadResult> {
  return simulateSubmission();
}

export async function submitContactMessage(_input: ContactMessageInput): Promise<LeadResult> {
  return simulateSubmission();
}
