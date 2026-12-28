'use server';

import { type Deliverable, submitDeliverableSchema } from '@up-skills-hub/shared';
import { z } from 'zod';
import { adminCall, invalidInput, notFoundResult } from '@/lib/admin/action-call';

/**
 * I2: the intern sends work for a deliverable. `form` holds the `file` and
 * the optional `note`; the API checks the file's bytes, size and ownership.
 */
export async function submitDeliverableAction(deliverableId: string, form: FormData) {
  if (!z.uuid().safeParse(deliverableId).success) return notFoundResult();
  const parsed = submitDeliverableSchema.safeParse({ note: form.get('note') ?? undefined });
  if (!parsed.success) return invalidInput(parsed);
  const file = form.get('file');
  if (!(file instanceof File) || file.size === 0) return notFoundResult();
  const body = new FormData();
  body.set('file', file);
  if (parsed.data.note) body.set('note', parsed.data.note);
  return adminCall<{ deliverable: Deliverable }>(
    (api) =>
      api.POST('/api/trainee/internship/deliverables/{id}/submission', {
        params: { path: { id: deliverableId } },
        body: {} as never,
        bodySerializer: () => body,
      }),
    '/trainee',
  );
}
