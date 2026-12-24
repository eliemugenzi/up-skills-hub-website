import 'server-only';
import {
  type AdminPartner,
  type AdminService,
  type AdminSiteContent,
  type AdminStories,
  adminStoriesResponseSchema,
  adminSiteContentSchema,
} from '@up-skills-hub/shared';
import { serverApi } from '@/lib/api/server';

/**
 * AD13 Services & partners (FR-ADM-08), read from the API with the
 * signed-in admin's cookies: hidden ones included, with admin fields.
 */
export async function listAdminServices(): Promise<AdminService[]> {
  const { data, error } = await (await serverApi()).GET('/api/admin/services');
  if (!data) throw new Error(`Could not load services: ${JSON.stringify(error)}`);
  return data.services;
}

export async function listAdminPartners(): Promise<AdminPartner[]> {
  const { data, error } = await (await serverApi()).GET('/api/admin/partners');
  if (!data) throw new Error(`Could not load partners: ${JSON.stringify(error)}`);
  return data.partners;
}

/** AD9 Site content: every section, who last published it, and the whole team. */
export async function getAdminSiteContent(): Promise<AdminSiteContent> {
  const { data, error } = await (await serverApi()).GET('/api/admin/site-content');
  if (!data) throw new Error(`Could not load site content: ${JSON.stringify(error)}`);
  return adminSiteContentSchema.parse(data);
}

/** AD12 Success stories: every story and project (hidden ones too) and the CEO message. */
export async function getAdminStories(): Promise<AdminStories> {
  const { data, error } = await (await serverApi()).GET('/api/admin/stories');
  if (!data) throw new Error(`Could not load success stories: ${JSON.stringify(error)}`);
  return adminStoriesResponseSchema.parse(data);
}
