'use server';

import {
  changeTrainerSchema,
  completeEnrolmentSchema,
  deliverableInputSchema,
  internshipDetailsSchema,
  recordMentorshipFeeSchema,
  reviewDeliverableSchema,
  createTraineeSchema,
  enrolmentProgressSchema,
  recordFeePaymentSchema,
  setInternshipStageSchema,
  TRAINEE_IMPORT_MAX_BYTES,
  traineeBulkSchema,
  type TraineeBulkResponse,
  type TraineeImportResponse,
  updateTraineeSchema,
} from '@up-skills-hub/shared';
import { z } from 'zod';
import {
  type AdminActionResult,
  adminCall,
  invalidInput,
  notFoundResult,
} from '@/lib/admin/action-call';

/*
 * FR-ADM-01 actions on trainee and intern accounts. Each checks its input
 * with the shared schema, then calls the API, which checks the admin role
 * and every rule again and writes the audit log.
 */

const idSchema = z.uuid();

export async function createTraineeAction(
  input: unknown,
): Promise<AdminActionResult<{ id: string; memberId: string }>> {
  const parsed = createTraineeSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) => api.POST('/api/admin/trainees', { body: parsed.data }));
}

export async function updateTraineeAction(id: string, input: unknown) {
  const parsed = updateTraineeSchema.safeParse(input);
  if (!idSchema.safeParse(id).success) return notFoundResult();
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) =>
    api.PATCH('/api/admin/trainees/{id}', { params: { path: { id } }, body: parsed.data }),
  );
}

export async function resetPasswordAction(id: string) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  return adminCall((api) =>
    api.POST('/api/admin/trainees/{id}/reset-password', { params: { path: { id } } }),
  );
}

export async function setActiveAction(id: string, active: boolean) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  return adminCall((api) =>
    active
      ? api.POST('/api/admin/trainees/{id}/reactivate', { params: { path: { id } } })
      : api.POST('/api/admin/trainees/{id}/deactivate', { params: { path: { id } } }),
  );
}

export async function bulkTraineesAction(
  input: unknown,
): Promise<AdminActionResult<TraineeBulkResponse>> {
  const parsed = traineeBulkSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) => api.POST('/api/admin/trainees/bulk', { body: parsed.data }));
}

/** Awards the badge (a completion date) or, with null, takes it back. */
export async function setBadgeAction(id: string, enrolmentId: string, completedOn: string | null) {
  if (!idSchema.safeParse(id).success || !idSchema.safeParse(enrolmentId).success) {
    return notFoundResult();
  }
  const path = { id, enrolmentId };
  if (completedOn === null) {
    return adminCall((api) =>
      api.DELETE('/api/admin/trainees/{id}/enrolments/{enrolmentId}/complete', {
        params: { path },
      }),
    );
  }
  const parsed = completeEnrolmentSchema.safeParse({ completedOn });
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) =>
    api.POST('/api/admin/trainees/{id}/enrolments/{enrolmentId}/complete', {
      params: { path },
      body: parsed.data,
    }),
  );
}

/** AD4: moves an intern to a stage of the internship, or clears it (null). */
export async function setStageAction(id: string, enrolmentId: string, stage: number | null) {
  if (!idSchema.safeParse(id).success || !idSchema.safeParse(enrolmentId).success) {
    return notFoundResult();
  }
  const parsed = setInternshipStageSchema.safeParse({ stage });
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) =>
    api.PUT('/api/admin/trainees/{id}/enrolments/{enrolmentId}/stage', {
      params: { path: { id, enrolmentId } },
      body: parsed.data,
    }),
  );
}

/** Checks (dryRun) or imports a CSV file; the form sends `file` and `dryRun`. */
export async function importTraineesAction(
  formData: FormData,
): Promise<AdminActionResult<TraineeImportResponse>> {
  const file = formData.get('file');
  const dryRun = formData.get('dryRun') === 'false' ? 'false' : 'true';
  if (!(file instanceof File) || file.size === 0 || file.size > TRAINEE_IMPORT_MAX_BYTES) {
    return { ok: false, message: 'Choose a .csv file of 500 KB or less.' };
  }
  const body = new FormData();
  body.set('file', file, file.name);
  body.set('dryRun', dryRun);
  return adminCall((api) =>
    api.POST('/api/admin/trainees/import', {
      body: body as never,
      bodySerializer: (value) => value as unknown as FormData,
    }),
  );
}

/** T7: start date, schedule and topics of one training enrolment (FR-TRN-01). */
export async function saveProgressAction(id: string, enrolmentId: string, input: unknown) {
  if (!idSchema.safeParse(id).success || !idSchema.safeParse(enrolmentId).success) {
    return notFoundResult();
  }
  const parsed = enrolmentProgressSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) =>
    api.PUT('/api/admin/trainees/{id}/enrolments/{enrolmentId}/progress', {
      params: { path: { id, enrolmentId } },
      body: parsed.data,
    }),
  );
}

/** T7: records a monthly fee paid to Up Skills Hub. */
export async function recordFeeAction(id: string, enrolmentId: string, input: unknown) {
  if (!idSchema.safeParse(id).success || !idSchema.safeParse(enrolmentId).success) {
    return notFoundResult();
  }
  const parsed = recordFeePaymentSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) =>
    api.POST('/api/admin/trainees/{id}/enrolments/{enrolmentId}/fee-payments', {
      params: { path: { id, enrolmentId } },
      body: parsed.data,
    }),
  );
}

/** T7: removes a fee payment recorded by mistake. */
export async function deleteFeeAction(id: string, enrolmentId: string, paymentId: string) {
  if (
    !idSchema.safeParse(id).success ||
    !idSchema.safeParse(enrolmentId).success ||
    !idSchema.safeParse(paymentId).success
  ) {
    return notFoundResult();
  }
  return adminCall((api) =>
    api.DELETE('/api/admin/trainees/{id}/enrolments/{enrolmentId}/fee-payments/{paymentId}', {
      params: { path: { id, enrolmentId, paymentId } },
    }),
  );
}

// I2 My internship: the staff side (FR-INT-01).

const ids = (...values: string[]) => values.every((value) => idSchema.safeParse(value).success);
const internshipPath = '/api/admin/trainees/{id}/enrolments/{enrolmentId}/internship' as const;

export async function saveInternshipAction(id: string, enrolmentId: string, input: unknown) {
  if (!ids(id, enrolmentId)) return notFoundResult();
  const parsed = internshipDetailsSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) =>
    api.PUT(internshipPath, { params: { path: { id, enrolmentId } }, body: parsed.data }),
  );
}

export async function addDeliverableAction(id: string, enrolmentId: string, input: unknown) {
  if (!ids(id, enrolmentId)) return notFoundResult();
  const parsed = deliverableInputSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) =>
    api.POST(`${internshipPath}/deliverables`, {
      params: { path: { id, enrolmentId } },
      body: parsed.data,
    }),
  );
}

export async function updateDeliverableAction(
  id: string,
  enrolmentId: string,
  deliverableId: string,
  input: unknown,
) {
  if (!ids(id, enrolmentId, deliverableId)) return notFoundResult();
  const parsed = deliverableInputSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) =>
    api.PUT(`${internshipPath}/deliverables/{deliverableId}`, {
      params: { path: { id, enrolmentId, deliverableId } },
      body: parsed.data,
    }),
  );
}

export async function removeDeliverableAction(
  id: string,
  enrolmentId: string,
  deliverableId: string,
) {
  if (!ids(id, enrolmentId, deliverableId)) return notFoundResult();
  return adminCall((api) =>
    api.DELETE(`${internshipPath}/deliverables/{deliverableId}`, {
      params: { path: { id, enrolmentId, deliverableId } },
    }),
  );
}

export async function reviewDeliverableAction(
  id: string,
  enrolmentId: string,
  deliverableId: string,
  input: unknown,
) {
  if (!ids(id, enrolmentId, deliverableId)) return notFoundResult();
  const parsed = reviewDeliverableSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) =>
    api.POST(`${internshipPath}/deliverables/{deliverableId}/review`, {
      params: { path: { id, enrolmentId, deliverableId } },
      body: parsed.data,
    }),
  );
}

export async function recordMentorshipFeeAction(id: string, enrolmentId: string, input: unknown) {
  if (!ids(id, enrolmentId)) return notFoundResult();
  const parsed = recordMentorshipFeeSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) =>
    api.POST(`${internshipPath}/fee`, { params: { path: { id, enrolmentId } }, body: parsed.data }),
  );
}

export async function deleteMentorshipFeeAction(
  id: string,
  enrolmentId: string,
  paymentId: string,
) {
  if (!ids(id, enrolmentId, paymentId)) return notFoundResult();
  return adminCall((api) =>
    api.DELETE(`${internshipPath}/fee/{paymentId}`, {
      params: { path: { id, enrolmentId, paymentId } },
    }),
  );
}

/** FR-TRA-05: a new trainer for one person's program, or for several in one program. */
export async function changeTrainerAction(input: unknown) {
  const parsed = changeTrainerSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) => api.POST('/api/admin/trainer-assignments', { body: parsed.data }));
}
