'use server';

import {
  type EmployerTask,
  type Payment,
  type SimulatedAnswer,
  simulatedAnswerSchema,
  startPaymentSchema,
  taskFormSchema,
} from '@up-skills-hub/shared';
import { z } from 'zod';
import { adminCall, invalidInput, notFoundResult } from '@/lib/admin/action-call';

/*
 * M5–M6 actions (FR-PST-01–03). Each checks its input with the shared schema,
 * then calls the API, which checks the employer, ownership, the fee rules and
 * the task's status again. Payment status only changes through the provider's
 * signed webhook; here the simulated prompt's answer is passed on to the API,
 * which sends that webhook itself (no real provider is connected).
 */

const idSchema = z.uuid();

/** Creates a task or, with an id, edits one waiting for payment; `form` holds new `attachments`. */
export async function saveTaskAction(id: string | null, input: unknown, form: FormData) {
  const parsed = taskFormSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  if (id !== null && !idSchema.safeParse(id).success) return notFoundResult();
  const body = new FormData();
  body.set('data', JSON.stringify(parsed.data));
  for (const file of form.getAll('attachments')) {
    if (file instanceof File && file.size > 0) body.append('attachments', file);
  }
  const send = { body: {} as never, bodySerializer: () => body };
  return adminCall<{ task: EmployerTask }>(
    (api) =>
      id
        ? api.PUT('/api/employer/tasks/{id}', { params: { path: { id } }, ...send })
        : api.POST('/api/employer/tasks', send),
    '/jobs/new',
  );
}

export async function startPaymentAction(taskId: string, input: unknown) {
  if (!idSchema.safeParse(taskId).success) return notFoundResult();
  const parsed = startPaymentSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall(
    (api) =>
      api.POST('/api/employer/tasks/{id}/payments', {
        params: { path: { id: taskId } },
        body: parsed.data,
      }),
    false,
  );
}

/** The payment's current state, for the waiting prompt (no page refresh). */
export async function paymentStatusAction(id: string) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  return adminCall<{ payment: Payment }>(
    (api) => api.GET('/api/employer/payments/{id}', { params: { path: { id } } }),
    false,
  );
}

/** The simulated phone prompt's or checkout page's answer. */
export async function simulatePaymentAction(id: string, answer: SimulatedAnswer) {
  const parsed = simulatedAnswerSchema.safeParse({ answer });
  if (!idSchema.safeParse(id).success || !parsed.success) return notFoundResult();
  return adminCall<{ payment: Payment }>(
    (api) =>
      api.POST('/api/employer/payments/{id}/simulate', {
        params: { path: { id } },
        body: parsed.data,
      }),
    '/jobs/new',
  );
}

export async function cancelPaymentAction(id: string) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  return adminCall<{ payment: Payment }>(
    (api) => api.POST('/api/employer/payments/{id}/cancel', { params: { path: { id } } }),
    false,
  );
}
