import { Users } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { type ReactNode } from 'react';
import { Logo } from '@/components/brand/logo';
import { Media } from '@/components/ui/media';
import { cn } from '@/lib/cn';
import { getSiteContent } from '@/lib/data/content';

/**
 * A1 / A2 split layout: a dark green brand panel on the left (from 1024px)
 * and the form on the right. The photo and the trainee count come from the
 * editable site content (FR-ADM-08).
 */
export async function AuthSplitLayout({
  children,
  width = 'auth',
}: {
  children: ReactNode;
  /** `wide` for the employer registration form. */
  width?: 'auth' | 'wide';
}) {
  const [t, content] = await Promise.all([getTranslations('Auth'), getSiteContent()]);
  const stat = content.achievements[0];
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-2">
      <aside className="hidden flex-col justify-center gap-2xl bg-surface-inverse px-4xl py-5xl text-on-surface-inverse lg:flex">
        <Link
          href="/"
          aria-label={t('homeLink')}
          className="self-start rounded-full focus-ring-on-dark"
        >
          <Logo tone="inverse" />
        </Link>
        <p className="max-w-prose text-h2">{t('panel.tagline')}</p>
        <Media
          src={content.hero.imageUrl}
          alt={content.hero.imageAlt}
          ratio="16/9"
          sizes="50vw"
          className="border-on-surface-inverse/20"
        />
        {stat ? (
          <p className="flex items-center gap-md text-h3">
            <span className="flex size-10 items-center justify-center rounded-full bg-on-surface-inverse/10">
              <Users className="size-5" strokeWidth={1.75} aria-hidden />
            </span>
            {stat.value} {stat.label.toLowerCase()}
          </p>
        ) : null}
      </aside>
      <main id="main" className="flex items-center justify-center px-lg py-3xl sm:px-xl">
        <div
          className={cn(
            'flex w-full flex-col gap-xl',
            width === 'wide' ? 'max-w-prose' : 'max-w-auth',
          )}
        >
          <Link href="/" aria-label={t('homeLink')} className="self-start rounded-full focus-ring">
            <Logo />
          </Link>
          {children}
        </div>
      </main>
    </div>
  );
}
