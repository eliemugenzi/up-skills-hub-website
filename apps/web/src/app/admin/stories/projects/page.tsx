import { ProjectDrawer } from '@/components/admin/stories/project-drawer';
import { ProjectList } from '@/components/admin/stories/project-list';
import { StoriesHeader } from '@/components/admin/stories/stories-header';
import { getAdminStories } from '@/lib/data/admin-content';

export { generateMetadata } from '../page';

/** AD12 Success stories → Projects by trainees (FR-STR-03). */
export default async function AdminProjectsPage() {
  const data = await getAdminStories();
  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <StoriesHeader
        active="projects"
        counts={{
          testimonials: data.testimonials.filter((story) => story.type === 'TESTIMONIAL').length,
          internships: data.testimonials.filter((story) => story.type === 'INTERNSHIP').length,
          projects: data.projects.length,
        }}
        action={<ProjectDrawer />}
      />
      <ProjectList projects={data.projects} />
    </div>
  );
}
