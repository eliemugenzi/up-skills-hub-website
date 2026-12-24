import { z } from 'zod';
import { contentIconSchema, partnerSchema, serviceSchema } from '../content/index.js';

/*
 * AD13 Services & partners (FR-ADM-08): what admins edit. The six services
 * are fixed (their slugs are in links and inbox requests): admins edit, hide
 * and reorder them. Partners can also be added and deleted.
 */

export const SERVICE_NAME_MAX = 80;
export const SERVICE_SUMMARY_MAX = 200;
export const SERVICE_DESCRIPTION_MAX = 1500;
export const SERVICE_BENEFIT_MAX = 140;
export const SERVICE_BENEFITS_MAX = 6;
export const PARTNER_NAME_MAX = 120;

/** Service photos and partner logos: PNG, JPG or WebP, judged by their bytes. No SVG (scripts). */
export const CONTENT_IMAGE_UPLOAD = {
  mimeTypes: ['image/png', 'image/jpeg', 'image/webp'],
  maxBytes: 2 * 1024 * 1024,
} as const;
export type ContentImageType = (typeof CONTENT_IMAGE_UPLOAD.mimeTypes)[number];

/** The real type of an image from its first 12 bytes, whatever its name says. */
export function detectImageType(head: Uint8Array): ContentImageType | null {
  const at = (offset: number, bytes: number[]) =>
    bytes.every((byte, index) => head[offset + index] === byte);
  if (at(0, [0x89, 0x50, 0x4e, 0x47])) return 'image/png';
  if (at(0, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  // "RIFF" ... "WEBP"
  if (at(0, [0x52, 0x49, 0x46, 0x46]) && at(8, [0x57, 0x45, 0x42, 0x50])) return 'image/webp';
  return null;
}

export const MoveDirection = { UP: 'UP', DOWN: 'DOWN' } as const;
export type MoveDirection = (typeof MoveDirection)[keyof typeof MoveDirection];
export const moveSchema = z.object({ direction: z.enum([MoveDirection.UP, MoveDirection.DOWN]) });
export type MoveInput = z.infer<typeof moveSchema>;

export const visibilitySchema = z.object({ visible: z.boolean() });
export type VisibilityInput = z.infer<typeof visibilitySchema>;

const text = (max: number, empty: string) =>
  z.string().trim().min(1, empty).max(max, `Use at most ${max} characters.`);

export const adminServiceSchema = serviceSchema.extend({
  visible: z.boolean(),
  /** Service requests received since the 1st of this month (Kigali time), from AD10. */
  requestsThisMonth: z.number().int(),
});
export type AdminService = z.infer<typeof adminServiceSchema>;

export const adminServiceListResponseSchema = z.object({ services: z.array(adminServiceSchema) });
export const adminServiceResponseSchema = z.object({ service: adminServiceSchema });

export const updateServiceSchema = z.object({
  name: text(SERVICE_NAME_MAX, 'Enter the service name.'),
  icon: contentIconSchema,
  summary: text(SERVICE_SUMMARY_MAX, 'Enter a short description.'),
  description: text(SERVICE_DESCRIPTION_MAX, 'Enter the full description.'),
  benefits: z
    .array(
      z.string().trim().max(SERVICE_BENEFIT_MAX, `Use at most ${SERVICE_BENEFIT_MAX} characters.`),
    )
    .max(SERVICE_BENEFITS_MAX)
    // Empty lines in the form are dropped, not refused.
    .transform((lines) => lines.filter(Boolean))
    .refine((lines) => lines.length > 0, 'Add at least one benefit.'),
});
export type UpdateServiceInput = z.input<typeof updateServiceSchema>;

export const adminPartnerSchema = partnerSchema.extend({
  visible: z.boolean(),
  sortOrder: z.number().int(),
});
export type AdminPartner = z.infer<typeof adminPartnerSchema>;

export const adminPartnerListResponseSchema = z.object({ partners: z.array(adminPartnerSchema) });
export const adminPartnerResponseSchema = z.object({ partner: adminPartnerSchema });

/** The website is optional; "imena.rw" is accepted and stored as https://imena.rw. */
export const partnerWebsiteSchema = z
  .string()
  .trim()
  .max(300)
  .transform((value) => (value && !/^https?:\/\//i.test(value) ? `https://${value}` : value))
  .pipe(
    z.union([z.literal(''), z.url({ protocol: /^https?$/, error: 'Enter a valid web address.' })]),
  );

export const partnerInputSchema = z.object({
  name: text(PARTNER_NAME_MAX, 'Enter the partner name.'),
  websiteUrl: partnerWebsiteSchema,
  visible: z.boolean(),
});
export type PartnerInput = z.input<typeof partnerInputSchema>;

/** Public lists (FR-SRV-01, the "Trusted by" strip): only what is visible, in order. */
export const serviceListResponseSchema = z.object({ services: z.array(serviceSchema) });
export const partnerListResponseSchema = z.object({ partners: z.array(partnerSchema) });
