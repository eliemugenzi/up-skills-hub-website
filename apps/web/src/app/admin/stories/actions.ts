'use server';

import {
  leadershipInputSchema,
  type MoveDirection,
  moveSchema,
  projectInputSchema,
  storyInputSchema,
  visibilitySchema,
} from '@up-skills-hub/shared';
import { updateTag } from 'next/cache';
import { z } from 'zod';
import { adminCall, invalidInput, notFoundResult } from '@/lib/admin/action-call';
import { CONTENT_TAGS } from '@/lib/api/public';

/*
 * AD12 actions. Each checks its input again here, calls the API (which
 * checks the admin role, consent and every rule), then refreshes the public
 * pages' cached stories, so a change shows on the site at once.
 */

const idSchema = z.uuid();

async function refreshed<T extends { ok: boolean }>(result: T): Promise<T> {
  if (result.ok) updateTag(CONTENT_TAGS.stories);
  return result;
}

/** The multipart body: the fields as JSON in `data`, plus the chosen files. */
function multipart(input: unknown, form: FormData, files: string[]) {
  const body = new FormData();
  body.set('data', JSON.stringify(input));
  for (const name of files) {
    const file = form.get(name);
    if (file instanceof File && file.size > 0) body.set(name, file);
  }
  return { body: {} as never, bodySerializer: () => body };
}

/** Adds a story or, with an id, edits one; `form` may hold `photo` and `image`. */
export async function saveStoryAction(id: string | null, input: unknown, form: FormData) {
  const parsed = storyInputSchema.safeParse(input);
  if ((id !== null && !idSchema.safeParse(id).success) || !parsed.success) {
    return parsed.success ? notFoundResult() : invalidInput(parsed);
  }
  const send = multipart(input, form, ['photo', 'image']);
  return refreshed(
    await adminCall((api) =>
      id
        ? api.PUT('/api/admin/stories/{id}', { params: { path: { id } }, ...send })
        : api.POST('/api/admin/stories', send),
    ),
  );
}

export async function storyVisibilityAction(id: string, visible: boolean) {
  const parsed = visibilitySchema.safeParse({ visible });
  if (!idSchema.safeParse(id).success || !parsed.success) return notFoundResult();
  return refreshed(
    await adminCall((api) =>
      api.PUT('/api/admin/stories/{id}/visibility', {
        params: { path: { id } },
        body: parsed.data,
      }),
    ),
  );
}

export async function moveStoryAction(id: string, direction: MoveDirection) {
  const parsed = moveSchema.safeParse({ direction });
  if (!idSchema.safeParse(id).success || !parsed.success) return notFoundResult();
  return refreshed(
    await adminCall((api) =>
      api.POST('/api/admin/stories/{id}/move', { params: { path: { id } }, body: parsed.data }),
    ),
  );
}

export async function deleteStoryAction(id: string) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  return refreshed(
    await adminCall((api) => api.DELETE('/api/admin/stories/{id}', { params: { path: { id } } })),
  );
}

/** Adds a project or, with an id, edits one; `form` may hold an `image`. */
export async function saveProjectAction(id: string | null, input: unknown, form: FormData) {
  const parsed = projectInputSchema.safeParse(input);
  if ((id !== null && !idSchema.safeParse(id).success) || !parsed.success) {
    return parsed.success ? notFoundResult() : invalidInput(parsed);
  }
  const send = multipart(input, form, ['image']);
  return refreshed(
    await adminCall((api) =>
      id
        ? api.PUT('/api/admin/projects/{id}', { params: { path: { id } }, ...send })
        : api.POST('/api/admin/projects', send),
    ),
  );
}

export async function projectVisibilityAction(id: string, visible: boolean) {
  const parsed = visibilitySchema.safeParse({ visible });
  if (!idSchema.safeParse(id).success || !parsed.success) return notFoundResult();
  return refreshed(
    await adminCall((api) =>
      api.PUT('/api/admin/projects/{id}/visibility', {
        params: { path: { id } },
        body: parsed.data,
      }),
    ),
  );
}

export async function moveProjectAction(id: string, direction: MoveDirection) {
  const parsed = moveSchema.safeParse({ direction });
  if (!idSchema.safeParse(id).success || !parsed.success) return notFoundResult();
  return refreshed(
    await adminCall((api) =>
      api.POST('/api/admin/projects/{id}/move', { params: { path: { id } }, body: parsed.data }),
    ),
  );
}

export async function deleteProjectAction(id: string) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  return refreshed(
    await adminCall((api) => api.DELETE('/api/admin/projects/{id}', { params: { path: { id } } })),
  );
}

/** The CEO's message; `form` may hold a new `photo`. */
export async function saveLeadershipAction(input: unknown, form: FormData) {
  const parsed = leadershipInputSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  const send = multipart(input, form, ['photo']);
  return refreshed(await adminCall((api) => api.PUT('/api/admin/stories/leadership', send)));
}
