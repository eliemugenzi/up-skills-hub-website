'use server';

import {
  announcementInputSchema,
  internshipInputSchema,
  type MoveDirection,
  moveSchema,
  programInputSchema,
  visibilitySchema,
} from '@up-skills-hub/shared';
import { updateTag } from 'next/cache';
import { z } from 'zod';
import { adminCall, invalidInput, notFoundResult } from '@/lib/admin/action-call';
import { CONTENT_TAGS } from '@/lib/api/public';

/*
 * AD5 actions. Each checks its input again here, calls the API (which checks
 * the admin role and every rule), then refreshes the public pages' cached
 * programs, so a change shows on the site at once.
 */

const idSchema = z.uuid();

async function refreshed<T extends { ok: boolean }>(result: T, ...tags: string[]): Promise<T> {
  if (result.ok) for (const tag of [CONTENT_TAGS.programs, ...tags]) updateTag(tag);
  return result;
}

/** Adds a program (hidden) or, with an id, saves one. Returns the program's id. */
export async function saveProgramAction(id: string | null, input: unknown) {
  const parsed = programInputSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  if (id !== null && !idSchema.safeParse(id).success) return notFoundResult();
  const body = programInputSchema.parse(input) as never;
  const result = await adminCall((api) =>
    id
      ? api.PUT('/api/admin/programs/{id}', { params: { path: { id } }, body })
      : api.POST('/api/admin/programs', { body }),
  );
  return refreshed(result.ok ? { ok: true as const, id: result.data.program.id } : result);
}

export async function duplicateProgramAction(id: string) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  const result = await adminCall((api) =>
    api.POST('/api/admin/programs/{id}/duplicate', { params: { path: { id } } }),
  );
  return result.ok ? { ok: true as const, id: result.data.program.id } : result;
}

/** Publish (`visible` true) or unpublish. */
export async function programVisibilityAction(id: string, visible: boolean) {
  const parsed = visibilitySchema.safeParse({ visible });
  if (!idSchema.safeParse(id).success || !parsed.success) return notFoundResult();
  return refreshed(
    await adminCall((api) =>
      api.PUT('/api/admin/programs/{id}/visibility', {
        params: { path: { id } },
        body: parsed.data,
      }),
    ),
  );
}

export async function moveProgramAction(id: string, direction: MoveDirection) {
  const parsed = moveSchema.safeParse({ direction });
  if (!idSchema.safeParse(id).success || !parsed.success) return notFoundResult();
  return refreshed(
    await adminCall((api) =>
      api.POST('/api/admin/programs/{id}/move', { params: { path: { id } }, body: parsed.data }),
    ),
  );
}

export async function deleteProgramAction(id: string) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  return refreshed(
    await adminCall((api) => api.DELETE('/api/admin/programs/{id}', { params: { path: { id } } })),
  );
}

/** Uploads `form.outline` (a PDF) or `form.image`, replacing the current one. */
export async function programFileAction(id: string, kind: 'outline' | 'image', form: FormData) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  const file = form.get(kind);
  if (!(file instanceof File) || file.size === 0) return notFoundResult();
  const body = new FormData();
  body.set(kind, file);
  const send = { params: { path: { id } }, body: {} as never, bodySerializer: () => body };
  return refreshed(
    await adminCall((api) =>
      kind === 'outline'
        ? api.PUT('/api/admin/programs/{id}/outline', send)
        : api.PUT('/api/admin/programs/{id}/image', send),
    ),
  );
}

export async function removeOutlineAction(id: string) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  return refreshed(
    await adminCall((api) =>
      api.DELETE('/api/admin/programs/{id}/outline', { params: { path: { id } } }),
    ),
  );
}

/** The Academic Internship's levels and page texts; refreshes the site texts too. */
export async function saveInternshipAction(input: unknown) {
  const parsed = internshipInputSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return refreshed(
    await adminCall((api) =>
      api.PUT('/api/admin/programs/internship', { body: parsed.data as never }),
    ),
    CONTENT_TAGS.site,
  );
}

/** T7: posts an announcement the program's active trainees see on My program. */
export async function createAnnouncementAction(programId: string, input: unknown) {
  if (!z.uuid().safeParse(programId).success) return notFoundResult();
  const parsed = announcementInputSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) =>
    api.POST('/api/admin/programs/{id}/announcements', {
      params: { path: { id: programId } },
      body: parsed.data,
    }),
  );
}

/** T7: takes an announcement down. */
export async function deleteAnnouncementAction(programId: string, announcementId: string) {
  if (!z.uuid().safeParse(programId).success || !z.uuid().safeParse(announcementId).success) {
    return notFoundResult();
  }
  return adminCall(async (api) => {
    const result = await api.DELETE('/api/admin/programs/{id}/announcements/{announcementId}', {
      params: { path: { id: programId, announcementId } },
    });
    // 204 has no body; give adminCall something to treat as success.
    return { ...result, data: result.response.ok ? ({} as object) : undefined };
  });
}
