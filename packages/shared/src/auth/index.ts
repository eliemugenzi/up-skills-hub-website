/**
 * Cookie names set by the API. The web app only checks that the access
 * cookie exists (to redirect logged-out users); the API verifies it.
 */
export const AUTH_COOKIES = {
  ACCESS_TOKEN: 'ush_access',
  REFRESH_TOKEN: 'ush_refresh',
} as const;

/** FR-AUTH-01: Trainee ID format USH-YYYY-NNNN, e.g. USH-2027-0042. */
export const TRAINEE_ID_PATTERN = /^USH-\d{4}-\d{4}$/;
