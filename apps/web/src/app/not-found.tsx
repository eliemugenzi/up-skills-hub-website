import { getTranslations } from 'next-intl/server';
import { ButtonLink } from '@/components/ui/button';

export default async function NotFound() {
  const t = await getTranslations('NotFound');
  return (
    <main className="mx-auto flex min-h-screen max-w-prose flex-col items-start justify-center gap-lg px-lg sm:px-xl">
      <h1 className="text-h1-mobile lg:text-h1">{t('title')}</h1>
      <p className="text-body-lg text-on-surface-variant">{t('body')}</p>
      <ButtonLink href="/">{t('home')}</ButtonLink>
    </main>
  );
}
