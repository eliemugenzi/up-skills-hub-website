'use server';

import {
  createSkillSchema,
  mergeSkillSchema,
  type MoveDirection,
  moveSchema,
  SiteImageSection,
  SiteSection,
  teamMemberInputSchema,
  updateSiteSectionSchema,
  updateSkillSchema,
  visibilitySchema,
} from '@up-skills-hub/shared';
import { updateTag } from 'next/cache';
import { z } from 'zod';
import { adminCall, invalidInput, notFoundResult } from '@/lib/admin/action-call';
import { CONTENT_TAGS } from '@/lib/api/public';

/*
 * AD9 actions. Each checks its input again here, calls the API (which checks
 * the admin role and every rule), then refreshes the public pages' cached
 * site content, so publishing shows on the site at once.
 */

const idSchema = z.uuid();
const imageSectionSchema = z.enum(Object.values(SiteImageSection));

async function refreshed<T extends { ok: boolean }>(result: T): Promise<T> {
  if (result.ok) updateTag(CONTENT_TAGS.site);
  return result;
}

function fileFrom(form: FormData, name: string): File | null {
  const file = form.get(name);
  return file instanceof File && file.size > 0 ? file : null;
}

/** Publishes one section: `input` is `{ section, value }`. */
export async function publishSectionAction(input: unknown) {
  const parsed = updateSiteSectionSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  const { section } = parsed.data;
  // The raw value: the API applies the same schema (and its clean-ups) itself.
  const body = (input as { value: never }).value;
  return refreshed(
    await adminCall((api) => {
      switch (section) {
        case SiteSection.HERO:
          return api.PUT('/api/admin/site-content/hero', { body });
        case SiteSection.STATS:
          return api.PUT('/api/admin/site-content/stats', { body });
        case SiteSection.INTRO:
          return api.PUT('/api/admin/site-content/intro', { body });
        case SiteSection.ABOUT:
          return api.PUT('/api/admin/site-content/about', { body });
        case SiteSection.APPROACH:
          return api.PUT('/api/admin/site-content/approach', { body });
        case SiteSection.CONTACT:
          return api.PUT('/api/admin/site-content/contact', { body });
        case SiteSection.SOCIAL:
          return api.PUT('/api/admin/site-content/social', { body });
      }
    }),
  );
}

/** `form` holds the new photo as `image`. */
export async function sectionImageAction(section: SiteImageSection, form: FormData) {
  const image = fileFrom(form, 'image');
  if (!imageSectionSchema.safeParse(section).success || !image) return notFoundResult();
  const body = new FormData();
  body.set('image', image);
  return refreshed(
    await adminCall((api) =>
      api.PUT('/api/admin/site-content/{section}/image', {
        params: { path: { section } },
        body: {} as never,
        bodySerializer: () => body,
      }),
    ),
  );
}

/** Adds a team member or, with an id, edits one; `form` may hold a `photo`. */
export async function saveTeamMemberAction(id: string | null, input: unknown, form: FormData) {
  const parsed = teamMemberInputSchema.safeParse(input);
  if ((id !== null && !idSchema.safeParse(id).success) || !parsed.success) {
    return parsed.success ? notFoundResult() : invalidInput(parsed);
  }
  const body = new FormData();
  body.set('data', JSON.stringify(input));
  const photo = fileFrom(form, 'photo');
  if (photo) body.set('photo', photo);
  const send = { body: {} as never, bodySerializer: () => body };
  return refreshed(
    await adminCall((api) =>
      id
        ? api.PUT('/api/admin/team/{id}', { params: { path: { id } }, ...send })
        : api.POST('/api/admin/team', send),
    ),
  );
}

export async function teamVisibilityAction(id: string, visible: boolean) {
  const parsed = visibilitySchema.safeParse({ visible });
  if (!idSchema.safeParse(id).success || !parsed.success) return notFoundResult();
  return refreshed(
    await adminCall((api) =>
      api.PUT('/api/admin/team/{id}/visibility', { params: { path: { id } }, body: parsed.data }),
    ),
  );
}

export async function moveTeamMemberAction(id: string, direction: MoveDirection) {
  const parsed = moveSchema.safeParse({ direction });
  if (!idSchema.safeParse(id).success || !parsed.success) return notFoundResult();
  return refreshed(
    await adminCall((api) =>
      api.POST('/api/admin/team/{id}/move', { params: { path: { id } }, body: parsed.data }),
    ),
  );
}

export async function deleteTeamMemberAction(id: string) {
  if (!idSchema.safeParse(id).success) return notFoundResult();
  return refreshed(
    await adminCall((api) => api.DELETE('/api/admin/team/{id}', { params: { path: { id } } })),
  );
}

// Skills list (AD9). Only dashboards read it for now, so no public cache to refresh.

export async function createSkillAction(input: unknown) {
  const parsed = createSkillSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) => api.POST('/api/admin/skills', { body: parsed.data }));
}

/** Rename, move to another category, hide or show. */
export async function updateSkillAction(id: string, input: unknown) {
  const parsed = updateSkillSchema.safeParse(input);
  if (!idSchema.safeParse(id).success) return notFoundResult();
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) =>
    api.PATCH('/api/admin/skills/{id}', { params: { path: { id } }, body: parsed.data }),
  );
}

export async function mergeSkillAction(id: string, intoId: string) {
  const parsed = mergeSkillSchema.safeParse({ intoId });
  if (!idSchema.safeParse(id).success) return notFoundResult();
  if (!parsed.success) return invalidInput(parsed);
  return adminCall((api) =>
    api.POST('/api/admin/skills/{id}/merge', { params: { path: { id } }, body: parsed.data }),
  );
}
