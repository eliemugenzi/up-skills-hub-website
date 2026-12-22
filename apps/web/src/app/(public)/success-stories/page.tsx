import type { Metadata } from 'next';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { ProjectGrid } from '@/components/stories/project-grid';
import { StoriesHeader } from '@/components/stories/stories-header';
import { parseStoryTab, storyTabHref } from '@/components/stories/stories-tabs';
import { LeadershipTestimonial } from '@/components/stories/leadership-testimonial';
import { TestimonialList } from '@/components/stories/testimonial-list';
import { Section, SectionHeader } from '@/components/ui/section';
import {
  getLeadershipTestimonial,
  listSuccessProjects,
  listTestimonials,
} from '@/lib/data/content';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('SuccessStories.meta');
  return { title: t('title'), description: t('description') };
}

/**
 * P9 Success Stories (FR-STR-01–03). The active tab lives in `?tab=` so each
 * category can be linked to. The testimonials tab opens with the CEO's
 * message (client feedback) and also previews projects, as in the Stitch
 * design.
 */
export default async function SuccessStoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const tab = parseStoryTab((await searchParams).tab);
  const t = await getTranslations('SuccessStories');

  if (tab === 'projects') {
    const projects = await listSuccessProjects();
    return (
      <>
        <StoriesHeader active={tab} />
        <Section aria-labelledby="projects-title" containerClassName="flex flex-col gap-3xl">
          <h2 id="projects-title" className="sr-only">
            {t('tabs.projects')}
          </h2>
          <ProjectGrid
            projects={projects}
            empty={{ title: t('projects.emptyTitle'), text: t('projects.emptyText') }}
          />
        </Section>
      </>
    );
  }

  const type = tab === 'internships' ? 'INTERNSHIP' : 'TESTIMONIAL';
  const [testimonials, projects, leader] = await Promise.all([
    listTestimonials({ type }),
    tab === 'testimonials' ? listSuccessProjects() : Promise.resolve([]),
    tab === 'testimonials' ? getLeadershipTestimonial() : Promise.resolve(null),
  ]);

  return (
    <>
      <StoriesHeader active={tab} />
      <Section aria-labelledby="stories-title" containerClassName="flex flex-col gap-3xl">
        {leader ? <LeadershipTestimonial testimonial={leader} /> : null}
        <h2 id="stories-title" className="sr-only">
          {t(`tabs.${tab}`)}
        </h2>
        <TestimonialList
          testimonials={testimonials}
          empty={{ title: t(`${tab}.emptyTitle`), text: t(`${tab}.emptyText`) }}
        />
      </Section>
      {projects.length ? (
        <Section
          tone="alt"
          aria-labelledby="projects-title"
          className="border-t border-outline"
          containerClassName="flex flex-col gap-3xl"
        >
          <SectionHeader
            id="projects-title"
            overline={t('projects.overline')}
            title={t('projects.title')}
          />
          <ProjectGrid
            projects={projects.slice(0, 3)}
            empty={{ title: t('projects.emptyTitle'), text: t('projects.emptyText') }}
          />
          {projects.length > 3 ? (
            <Link
              href={storyTabHref('projects')}
              className="inline-flex min-h-11 items-center gap-xs self-center rounded-sm text-label text-primary hover:text-primary-hover focus-ring"
            >
              {t('projects.viewAll')}
              <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
            </Link>
          ) : null}
        </Section>
      ) : null}
    </>
  );
}
