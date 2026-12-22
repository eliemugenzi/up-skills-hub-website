import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { type ReactNode } from 'react';
import { Logo } from '@/components/brand/logo';
import { Card } from '@/components/ui/card';

/**
 * A3 / A4 centred card on surface-alt with the logo above it (forgot and
 * reset password, first login, staff login). `below` sits under the card.
 */
export async function AuthCardLayout({
  children,
  below,
  wide = false,
}: {
  children: ReactNode;
  below?: ReactNode;
  wide?: boolean;
}) {
  const t = await getTranslations('Auth');
  return (
    <main
      id="main"
      className="flex min-h-screen flex-col items-center justify-center gap-xl bg-surface-alt px-lg py-3xl"
    >
      <Link href="/" aria-label={t('homeLink')} className="rounded-full focus-ring">
        <Logo />
      </Link>
      <Card
        className={wide ? 'w-full max-w-auth sm:max-w-120 sm:p-2xl' : 'w-full max-w-auth sm:p-2xl'}
      >
        {children}
      </Card>
      {below}
    </main>
  );
}
