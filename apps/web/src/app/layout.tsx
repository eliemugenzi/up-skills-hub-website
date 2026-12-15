import type { Metadata } from 'next';
import { Figtree } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { type ReactNode } from 'react';
import './globals.css';

const figtree = Figtree({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-figtree',
  display: 'swap',
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Metadata');
  return {
    title: { default: t('title'), template: `%s | ${t('title')}` },
    description: t('description'),
    icons: {
      icon: '/brand/up-skills-hub-emblem-192.png',
      apple: '/brand/up-skills-hub-emblem-apple.png',
    },
  };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale} className={figtree.variable}>
      <body className="min-h-screen bg-surface font-sans text-body-md text-on-surface">
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
