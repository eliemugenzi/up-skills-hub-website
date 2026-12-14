import { type SuccessProject } from '@up-skills-hub/shared';
import { FolderOpen } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { ProjectCard } from './project-card';

/** FR-STR-03: projects in a 1 / 2 / 3 column grid, with an empty state. */
export function ProjectGrid({
  projects,
  empty,
}: {
  projects: SuccessProject[];
  empty: { title: string; text: string };
}) {
  if (!projects.length) {
    return (
      <EmptyState
        icon={<FolderOpen strokeWidth={1.75} aria-hidden />}
        title={empty.title}
        description={empty.text}
      />
    );
  }
  return (
    <ul className="grid grid-cols-1 gap-xl sm:grid-cols-2 lg:grid-cols-3">
      {projects.map((project) => (
        <li key={project.id}>
          <ProjectCard project={project} />
        </li>
      ))}
    </ul>
  );
}
