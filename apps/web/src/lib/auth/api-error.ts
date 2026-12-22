import { type ApiError, apiErrorSchema } from '@up-skills-hub/shared';

/** Reads the API's `{ statusCode, code, message, details }` error, or null for anything else. */
export function readApiError(error: unknown): ApiError | null {
  const parsed = apiErrorSchema.safeParse(error);
  return parsed.success ? parsed.data : null;
}

/** A number inside the error's details, e.g. `attemptsLeft`. */
export function detailNumber(error: ApiError | null, key: string): number | undefined {
  const details = error?.details;
  if (typeof details !== 'object' || details === null) return undefined;
  const value = (details as Record<string, unknown>)[key];
  return typeof value === 'number' ? value : undefined;
}
