import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { MessagesPage } from '@/components/messages/messages-page';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Messages');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

/** E4 Messages (FR-HIR-02, FR-EMP-05). */
export default function EmployerMessagesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <MessagesPage role="EMPLOYER" searchParams={searchParams} />;
}
