'use server';

import { addInboxNoteSchema, setInboxStatusSchema } from '@up-skills-hub/shared';
import { z } from 'zod';
import { adminCall, invalidInput, notFoundResult } from '@/lib/admin/action-call';

const idSchema = z.uuid();

/*
 * AD10 actions on one inbox item. Each checks its input again here, calls the
 * API (which checks the admin role), then refreshes the page and the sidebar.
 */

export async function setInboxStatusAction(id: string, input: unknown) {
  const parsed = setInboxStatusSchema.safeParse(input);
  if (!idSchema.safeParse(id).success || !parsed.success) {
    return parsed.success ? notFoundResult() : invalidInput(parsed);
  }
  return adminCall((api) =>
    api.PUT('/api/admin/inbox/{id}/status', { params: { path: { id } }, body: parsed.data }),
  );
}

export async function addInboxNoteAction(id: string, input: unknown) {
  const parsed = addInboxNoteSchema.safeParse(input);
  if (!idSchema.safeParse(id).success || !parsed.success) {
    return parsed.success ? notFoundResult() : invalidInput(parsed);
  }
  return adminCall((api) =>
    api.POST('/api/admin/inbox/{id}/notes', { params: { path: { id } }, body: parsed.data }),
  );
}
