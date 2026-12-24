import { LeadershipForm } from '@/components/admin/stories/leadership-form';
import { StoriesHeader } from '@/components/admin/stories/stories-header';
import { getAdminStories } from '@/lib/data/admin-content';

export { generateMetadata } from '../page';

/** AD12 Success stories → CEO message (FR-STR-02). */
export default async function AdminCeoMessagePage() {
  const data = await getAdminStories();
  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <StoriesHeader
        active="ceo"
        counts={{
          testimonials: data.testimonials.filter((story) => story.type === 'TESTIMONIAL').length,
          internships: data.testimonials.filter((story) => story.type === 'INTERNSHIP').length,
          projects: data.projects.length,
        }}
      />
      <LeadershipForm message={data.leadership} published={data.leadershipPublished} />
    </div>
  );
}
