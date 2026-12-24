import { type StoryType } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { listProgramsIfAvailable } from '@/lib/data/content';
import { getAdminStories } from '@/lib/data/admin-content';
import { StoriesHeader } from './stories-header';
import { StoryDrawer } from './story-drawer';
import { StoryFilters } from './story-filters';
import { StoryList } from './story-list';

export type StorySearchParams = Promise<Record<string, string | string[] | undefined>>;

const one = (value: string | string[] | undefined) => (typeof value === 'string' ? value : '');
const INTERNSHIP_NAME = 'Academic Internship';

/** The names offered in the drawer's Program list: published programs plus Academic Internship. */
async function programNames(): Promise<string[]> {
  const names = ((await listProgramsIfAvailable()) ?? []).map((program) => program.name);
  return names.includes(INTERNSHIP_NAME) ? names : [...names, INTERNSHIP_NAME];
}

/** AD12 Testimonials and Internship experiences tabs (FR-ADM-08, FR-STR-01). */
export async function StoryTab({
  type,
  searchParams,
}: {
  type: StoryType;
  searchParams: StorySearchParams;
}) {
  const [t, data, programs, params] = await Promise.all([
    getTranslations('AdminStories'),
    getAdminStories(),
    programNames(),
    searchParams,
  ]);
  const status = ['published', 'hidden'].includes(one(params.status)) ? one(params.status) : '';
  const featured = ['yes', 'no'].includes(one(params.featured)) ? one(params.featured) : '';
  const program = one(params.program);

  const all = data.testimonials.filter((story) => story.type === type);
  const shown = all.filter(
    (story) =>
      (!status || story.visible === (status === 'published')) &&
      (!featured || story.featured === (featured === 'yes')) &&
      (!program || story.course === program),
  );
  const counts = {
    testimonials: data.testimonials.filter((story) => story.type === 'TESTIMONIAL').length,
    internships: data.testimonials.filter((story) => story.type === 'INTERNSHIP').length,
    projects: data.projects.length,
  };

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <StoriesHeader
        active={type === 'INTERNSHIP' ? 'internships' : 'testimonials'}
        counts={counts}
        action={<StoryDrawer type={type} programs={programs} />}
      />
      {all.length > 0 ? (
        <>
          <StoryFilters
            programs={[...new Set(all.map((story) => story.course))].sort()}
            counts={{
              all: all.length,
              published: all.filter((story) => story.visible).length,
              hidden: all.filter((story) => !story.visible).length,
              featured: all.filter((story) => story.featured).length,
            }}
            status={status}
            program={program}
            featured={featured}
          />
          <p className="rounded-md bg-surface-alt p-md text-body-sm text-on-surface-variant">
            {t('list.homeNote')}
          </p>
        </>
      ) : null}
      <StoryList
        stories={shown}
        total={all.length}
        filtered={Boolean(status || featured || program)}
        programs={programs}
      />
    </div>
  );
}
