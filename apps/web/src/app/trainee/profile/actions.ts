'use server';

import {
  type MoveDirection,
  moveSchema,
  type MyProfile,
  portfolioProjectFormSchema,
  updateMyProfileSchema,
  updateMySkillsSchema,
} from '@up-skills-hub/shared';
import { z } from 'zod';
import { adminCall, invalidInput, notFoundResult } from '@/lib/admin/action-call';

/*
 * T6 and T2 actions. Each checks its input here, then calls the API, which
 * checks the trainee role, ownership and every rule again. Every result
 * carries the updated profile, so the page shows the new strength at once.
 */

const idSchema = z.uuid();
const call = (run: Parameters<typeof adminCall<{ profile: MyProfile }>>[0]) =>
  adminCall(run, '/trainee');

export async function saveProfileAction(input: unknown) {
  const parsed = updateMyProfileSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return call((api) => api.PUT('/api/trainee/profile', { body: parsed.data }));
}

/** `form` holds the chosen `photo`; the API checks its bytes and size. */
export async function setPhotoAction(form: FormData) {
  const photo = form.get('photo');
  if (!(photo instanceof File) || photo.size === 0) return notFoundResult();
  const body = new FormData();
  body.set('photo', photo);
  return call((api) =>
    api.PUT('/api/trainee/profile/photo', { body: {} as never, bodySerializer: () => body }),
  );
}

export async function removePhotoAction() {
  return call((api) => api.DELETE('/api/trainee/profile/photo'));
}

export async function saveSkillsAction(input: unknown) {
  const parsed = updateMySkillsSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return call((api) => api.PUT('/api/trainee/profile/skills', { body: parsed.data }));
}

/** Adds a project or, with an id, edits one; `form` holds the new `images`. */
export async function saveProjectAction(id: string | null, input: unknown, form: FormData) {
  const parsed = portfolioProjectFormSchema.safeParse(input);
  if ((id !== null && !idSchema.safeParse(id).success) || !parsed.success) {
    return parsed.success ? notFoundResult() : invalidInput(parsed);
  }
  const body = new FormData();
  body.set('data', JSON.stringify(input));
  for (const image of form.getAll('images')) {
    if (image instanceof File && image.size > 0) body.append('images', image);
  }
  const send = { body: {} as never, bodySerializer: () => body };
  return call((api) =>
    id
      ? api.PUT('/api/trainee/profile/projects/{id}', { params: { path: { id } }, ...send })
      : api.POST('/api/trainee/profile/projects', send),
  );
}

export async function deleteProjectAction(id: string) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  return call((api) =>
    api.DELETE('/api/trainee/profile/projects/{id}', { params: { path: { id } } }),
  );
}

export async function moveProjectAction(id: string, direction: MoveDirection) {
  const parsed = moveSchema.safeParse({ direction });
  if (!idSchema.safeParse(id).success || !parsed.success) return notFoundResult();
  return call((api) =>
    api.POST('/api/trainee/profile/projects/{id}/move', {
      params: { path: { id } },
      body: parsed.data,
    }),
  );
}
