import { type SessionUser } from '@up-skills-hub/shared';
import { LayoutDashboard, LogOut } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { logout } from '@/app/(auth)/actions';

/**
 * Phase 1 "empty dashboard" (SRD §12.1): proves each role lands on its own
 * page after login. The real dashboards (T*, E*, AD*) replace the content.
 */
export async function DashboardPlaceholder({ user, title }: { user: SessionUser; title: string }) {
  const t = await getTranslations('Dashboard');
  const who = user.memberId ?? user.email ?? user.displayName;
  return (
    <div className="flex min-h-screen flex-col bg-surface-alt">
      <header className="border-b border-outline bg-surface">
        <div className="mx-auto flex h-18 max-w-content items-center justify-between gap-lg px-lg">
          <Link href="/" className="rounded-full focus-ring">
            <Logo />
          </Link>
          <form action={logout}>
            <Button type="submit" variant="ghost" size="compact">
              <LogOut className="size-5" strokeWidth={1.75} aria-hidden />
              {t('logout')}
            </Button>
          </form>
        </div>
      </header>
      <main
        id="main"
        className="mx-auto flex w-full max-w-content flex-1 flex-col gap-xl px-lg py-3xl"
      >
        <div className="flex flex-col gap-xs">
          <p className="text-overline text-on-surface-variant uppercase">{title}</p>
          <h1 className="text-h2-mobile text-on-surface lg:text-h2">
            {t('welcome', { name: user.displayName })}
          </h1>
          <p className="text-body-sm text-on-surface-variant">{t('signedInAs', { who })}</p>
        </div>
        <EmptyState
          icon={<LayoutDashboard strokeWidth={1.75} aria-hidden />}
          title={t('comingTitle')}
          description={t('comingText')}
        />
      </main>
    </div>
  );
}
