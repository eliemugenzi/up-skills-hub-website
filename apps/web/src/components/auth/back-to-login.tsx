import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { Role } from '@up-skills-hub/shared';
import { type ResetAudience } from '@/app/(auth)/search-params';
import { toUrlValue } from '@/lib/url-enum';

/** The login page for each audience: staff sign in at /admin/login. */
export function loginHrefFor(as?: ResetAudience): string {
  if (as === Role.ADMIN) return '/admin/login';
  return as ? `/login?as=${toUrlValue(as)}` : '/login';
}

/** "Back to login" link under the password cards, keeping the trainee/employer tab. */
export function BackToLogin({ as, label }: { as?: ResetAudience; label: string }) {
  return (
    <Link
      href={loginHrefFor(as)}
      className="inline-flex min-h-11 items-center justify-center gap-sm self-center rounded-sm text-label text-primary hover:underline focus-ring"
    >
      <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
      {label}
    </Link>
  );
}
