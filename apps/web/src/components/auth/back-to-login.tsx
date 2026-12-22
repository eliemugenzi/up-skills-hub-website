import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { type Audience } from '@/app/(auth)/search-params';
import { toUrlValue } from '@/lib/url-enum';

/** "Back to login" link under the password cards, keeping the trainee/employer tab. */
export function BackToLogin({ as, label }: { as?: Audience; label: string }) {
  return (
    <Link
      href={as ? `/login?as=${toUrlValue(as)}` : '/login'}
      className="inline-flex min-h-11 items-center justify-center gap-sm self-center rounded-sm text-label text-primary hover:underline focus-ring"
    >
      <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
      {label}
    </Link>
  );
}
