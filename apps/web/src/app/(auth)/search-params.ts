import { Role } from '@up-skills-hub/shared';
import { fromUrlValue } from '@/lib/url-enum';

export type SearchParams = Record<string, string | string[] | undefined>;
/** The two tabs of the login and forgot-password screens. */
export type Audience = typeof Role.TRAINEE | typeof Role.EMPLOYER;

export function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Who is resetting a password: the two tabs, or staff (`?as=staff`, from /admin/login). */
export type ResetAudience = Audience | typeof Role.ADMIN;

/** `?as=staff` is the staff variant of "Forgot password"; otherwise as audienceOf. */
export function resetAudienceOf(params: SearchParams): ResetAudience {
  return first(params.as) === 'staff' ? Role.ADMIN : audienceOf(params);
}

/** `?as=employer` selects the employer tab; anything else is the trainee tab. */
export function audienceOf(params: SearchParams): Audience {
  return fromUrlValue([Role.TRAINEE, Role.EMPLOYER], first(params.as)) ?? Role.TRAINEE;
}
