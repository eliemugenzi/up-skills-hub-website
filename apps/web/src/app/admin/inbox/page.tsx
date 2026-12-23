import { InboxKind } from '@up-skills-hub/shared';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { InboxPage, type InboxSearchParams } from '@/components/admin/inbox/inbox-page';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('AdminInbox');
  return {
    title: `${t('kinds.CONTACT')} · ${t('metaTitle')}`,
    robots: { index: false, follow: false },
  };
}

/** AD10 Inbox, Contact messages tab (FR-ADM-07, FR-CNT-02). */
export default function ContactMessagesPage({ searchParams }: { searchParams: InboxSearchParams }) {
  return <InboxPage kind={InboxKind.CONTACT} searchParams={searchParams} />;
}
