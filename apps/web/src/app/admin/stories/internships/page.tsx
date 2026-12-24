import { type StorySearchParams, StoryTab } from '@/components/admin/stories/story-tab';

export { generateMetadata } from '../page';

/** AD12 Success stories → Internship experiences. */
export default function AdminInternshipStoriesPage({
  searchParams,
}: {
  searchParams: StorySearchParams;
}) {
  return <StoryTab type="INTERNSHIP" searchParams={searchParams} />;
}
