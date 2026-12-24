'use server';

import {
  type MoveDirection,
  moveSchema,
  partnerInputSchema,
  updateServiceSchema,
  visibilitySchema,
} from '@up-skills-hub/shared';
import { updateTag } from 'next/cache';
import { z } from 'zod';
import { adminCall, invalidInput, notFoundResult } from '@/lib/admin/action-call';
import { CONTENT_TAGS } from '@/lib/api/public';

/*
 * AD13 actions. Each checks its input again here, calls the API (which
 * checks the admin role and every rule), then refreshes the admin pages and
 * the public pages' cached services or partners, so the site shows the
 * change at once.
 */

const slugSchema = z.string().regex(/^[a-z0-9-]{1,80}$/);
const idSchema = z.uuid();

async function refreshed<T extends { ok: boolean }>(result: T, tag: string): Promise<T> {
  if (result.ok) updateTag(tag);
  return result;
}

/** The file part of a form, or null when none was chosen. */
function fileFrom(form: FormData, name: string): File | null {
  const file = form.get(name);
  return file instanceof File && file.size > 0 ? file : null;
}

export async function updateServiceAction(slug: string, input: unknown) {
  const parsed = updateServiceSchema.safeParse(input);
  if (!slugSchema.safeParse(slug).success || !parsed.success) {
    return parsed.success ? notFoundResult() : invalidInput(parsed);
  }
  return refreshed(
    await adminCall((api) =>
      api.PUT('/api/admin/services/{slug}', { params: { path: { slug } }, body: parsed.data }),
    ),
    CONTENT_TAGS.services,
  );
}

export async function serviceVisibilityAction(slug: string, visible: boolean) {
  const parsed = visibilitySchema.safeParse({ visible });
  if (!slugSchema.safeParse(slug).success || !parsed.success) return notFoundResult();
  return refreshed(
    await adminCall((api) =>
      api.PUT('/api/admin/services/{slug}/visibility', {
        params: { path: { slug } },
        body: parsed.data,
      }),
    ),
    CONTENT_TAGS.services,
  );
}

export async function moveServiceAction(slug: string, direction: MoveDirection) {
  const parsed = moveSchema.safeParse({ direction });
  if (!slugSchema.safeParse(slug).success || !parsed.success) return notFoundResult();
  return refreshed(
    await adminCall((api) =>
      api.POST('/api/admin/services/{slug}/move', {
        params: { path: { slug } },
        body: parsed.data,
      }),
    ),
    CONTENT_TAGS.services,
  );
}

/** `form` holds the new photo as `image`. */
export async function serviceImageAction(slug: string, form: FormData) {
  const image = fileFrom(form, 'image');
  if (!slugSchema.safeParse(slug).success || !image) return notFoundResult();
  const body = new FormData();
  body.set('image', image);
  return refreshed(
    await adminCall((api) =>
      api.PUT('/api/admin/services/{slug}/image', {
        params: { path: { slug } },
        body: {} as never,
        bodySerializer: () => body,
      }),
    ),
    CONTENT_TAGS.services,
  );
}

/** Creates a partner (`logo` required) or, with an id, edits one (`logo` optional). */
export async function savePartnerAction(id: string | null, input: unknown, form: FormData) {
  const parsed = partnerInputSchema.safeParse(input);
  if ((id !== null && !idSchema.safeParse(id).success) || !parsed.success) {
    return parsed.success ? notFoundResult() : invalidInput(parsed);
  }
  const body = new FormData();
  body.set('data', JSON.stringify(input));
  const logo = fileFrom(form, 'logo');
  if (logo) body.set('logo', logo);
  const send = { body: {} as never, bodySerializer: () => body };
  return refreshed(
    await adminCall((api) =>
      id
        ? api.PUT('/api/admin/partners/{id}', { params: { path: { id } }, ...send })
        : api.POST('/api/admin/partners', send),
    ),
    CONTENT_TAGS.partners,
  );
}

export async function partnerVisibilityAction(id: string, visible: boolean) {
  const parsed = visibilitySchema.safeParse({ visible });
  if (!idSchema.safeParse(id).success || !parsed.success) return notFoundResult();
  return refreshed(
    await adminCall((api) =>
      api.PUT('/api/admin/partners/{id}/visibility', {
        params: { path: { id } },
        body: parsed.data,
      }),
    ),
    CONTENT_TAGS.partners,
  );
}

export async function movePartnerAction(id: string, direction: MoveDirection) {
  const parsed = moveSchema.safeParse({ direction });
  if (!idSchema.safeParse(id).success || !parsed.success) return notFoundResult();
  return refreshed(
    await adminCall((api) =>
      api.POST('/api/admin/partners/{id}/move', { params: { path: { id } }, body: parsed.data }),
    ),
    CONTENT_TAGS.partners,
  );
}

export async function deletePartnerAction(id: string) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  return refreshed(
    await adminCall((api) => api.DELETE('/api/admin/partners/{id}', { params: { path: { id } } })),
    CONTENT_TAGS.partners,
  );
}
