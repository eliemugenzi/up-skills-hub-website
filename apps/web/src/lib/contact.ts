import { formatPhone } from '@up-skills-hub/shared';

/** The phone number as a tel: link (click to call on mobile, FR-CNT-01). */
export function telHref(phone: string): string {
  // Always dial the full international number, e.g. tel:+250788412900.
  return `tel:${formatPhone(phone).replace(/[^\d+]/g, '')}`;
}

/** Google Maps embed URL for a search query; needs no API key. */
export function mapEmbedUrl(query: string): string {
  return `https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed`;
}

/** Link that opens the location in Google Maps. */
export function mapLinkUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/** wa.me wants the number in international form with digits only. */
export function whatsappHref(number: string): string {
  // wa.me needs the full international number without the +.
  return `https://wa.me/${formatPhone(number).replace(/\D/g, '')}`;
}
