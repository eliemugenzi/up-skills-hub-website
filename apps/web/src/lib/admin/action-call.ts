import 'server-only';
import { revalidatePath } from 'next/cache';
import { getTranslations } from 'next-intl/server';
import { type z } from 'zod';
import { serverApi } from '@/lib/api/server';

/** What an admin server action returns to its form or button. */
export type AdminActionResult<T = undefined> =
  | ({ ok: true } & (T extends undefined ? object : { data: T }))
  | { ok: false; message: string; fieldErrors?: Record<string, string> };

/**
 * Calls the API with the signed-in user's cookies (the API checks the role
 * and every rule again), refreshes the dashboard on success (`/admin`, or the
 * `refresh` path given, e.g. `/trainee`; `false` for reads such as polling),
 * and turns API errors into a message plus errors per field.
 */
export async function adminCall<T>(
  run: (api: Awaited<ReturnType<typeof serverApi>>) => Promise<{
    data?: T;
    error?: { message?: string; details?: unknown };
    response: Response;
  }>,
  refresh: string | false = '/admin',
): Promise<AdminActionResult<T>> {
  const t = await getTranslations('AdminErrors');
  try {
    const { data, error, response } = await run(await serverApi());
    if (response.ok && data !== undefined) {
      if (refresh) revalidatePath(refresh, 'layout');
      return { ok: true, data } as AdminActionResult<T>;
    }
    if (response.status === 401) return { ok: false, message: t('expired') };
    return {
      ok: false,
      message: error?.message ?? t('generic'),
      fieldErrors: fieldErrorsFrom(error?.details),
    };
  } catch {
    return { ok: false, message: t('generic') };
  }
}

export function fieldErrorsFrom(details: unknown): Record<string, string> | undefined {
  if (!Array.isArray(details)) return undefined;
  const errors: Record<string, string> = {};
  for (const issue of details as { path?: unknown[]; message?: string }[]) {
    const field = issue.path?.[0];
    if (typeof field === 'string' && issue.message && !errors[field]) errors[field] = issue.message;
  }
  return Object.keys(errors).length ? errors : undefined;
}

/** The result for input that failed the shared schema before reaching the API. */
export async function invalidInput(
  parsed: z.ZodSafeParseError<unknown>,
): Promise<AdminActionResult<never>> {
  const t = await getTranslations('AdminErrors');
  return { ok: false, message: t('generic'), fieldErrors: fieldErrorsFrom(parsed.error.issues) };
}

export async function notFoundResult(): Promise<AdminActionResult<never>> {
  const t = await getTranslations('AdminErrors');
  return { ok: false, message: t('notFound') };
}
