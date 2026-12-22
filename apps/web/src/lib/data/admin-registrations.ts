import 'server-only';
import {
  type RegistrationCounts,
  type RegistrationDetail,
  type RegistrationListQuery,
  type RegistrationSummary,
} from '@up-skills-hub/shared';
import { cache } from 'react';
import { serverApi } from '@/lib/api/server';

/**
 * The Admin's registrations (FR-ADM-07), read from the API with the
 * signed-in admin's cookies. The API checks the role on every call.
 */

/** Counts per status for the sidebar badge; null if the API did not answer (the badge is then hidden). */
export const getRegistrationCounts = cache(async (): Promise<RegistrationCounts | null> => {
  try {
    const { data } = await (await serverApi()).GET('/api/admin/registrations/counts');
    return data?.counts ?? null;
  } catch (cause) {
    console.error('Registration counts are unavailable.', cause);
    return null;
  }
});

export async function listRegistrations(
  query: RegistrationListQuery,
): Promise<{ registrations: RegistrationSummary[]; counts: RegistrationCounts }> {
  const { data, error } = await (
    await serverApi()
  ).GET('/api/admin/registrations', {
    params: { query },
  });
  if (!data) throw new Error(`Could not load registrations: ${JSON.stringify(error)}`);
  return data;
}

/** One registration, or null when there is none with that id. */
export async function getRegistration(id: string): Promise<RegistrationDetail | null> {
  const { data, error, response } = await (
    await serverApi()
  ).GET('/api/admin/registrations/{id}', {
    params: { path: { id } },
  });
  if (response.status === 404 || response.status === 400) return null;
  if (!data) throw new Error(`Could not load the registration: ${JSON.stringify(error)}`);
  return data.registration;
}
