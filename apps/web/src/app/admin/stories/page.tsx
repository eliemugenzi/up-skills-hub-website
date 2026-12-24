import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { type StorySearchParams, StoryTab } from '@/components/admin/stories/story-tab';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('AdminStories');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

/** AD12 Success stories → Testimonials. */
export default function AdminTestimonialsPage({
  searchParams,
}: {
  searchParams: StorySearchParams;
}) {
  return <StoryTab type="TESTIMONIAL" searchParams={searchParams} />;
}
