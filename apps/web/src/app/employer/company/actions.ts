'use server';

import { type CompanyProfile, updateCompanyProfileSchema } from '@up-skills-hub/shared';
import { adminCall, invalidInput, notFoundResult } from '@/lib/admin/action-call';

/*
 * E7 actions. Each checks its input here, then calls the API, which checks
 * the employer role and every rule again. Every result carries the updated
 * profile, so the preview and checklist follow at once.
 */

const call = (run: Parameters<typeof adminCall<{ profile: CompanyProfile }>>[0]) =>
  adminCall(run, '/employer');

export async function saveCompanyAction(input: unknown) {
  const parsed = updateCompanyProfileSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed);
  return call((api) => api.PUT('/api/employer/company', { body: parsed.data }));
}

/** `form` holds the chosen `logo`; the API checks its bytes and size. */
export async function setLogoAction(form: FormData) {
  const logo = form.get('logo');
  if (!(logo instanceof File) || logo.size === 0) return notFoundResult();
  const body = new FormData();
  body.set('logo', logo);
  return call((api) =>
    api.PUT('/api/employer/company/logo', { body: {} as never, bodySerializer: () => body }),
  );
}

export async function removeLogoAction() {
  return call((api) => api.DELETE('/api/employer/company/logo'));
}
