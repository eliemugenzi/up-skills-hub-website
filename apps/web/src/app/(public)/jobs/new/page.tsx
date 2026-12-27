import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { NotEmployerPanel, PostJobLayout } from '@/components/jobs/post-job-layout';
import { TaskForm } from '@/components/jobs/task-form';
import { getPostingInfo } from '@/lib/data/employer-tasks';
import { getSkills } from '@/lib/data/talent';
import { employerForPosting } from '@/lib/jobs/posting-access';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('PostJob.meta');
  return { title: t('title'), description: t('description') };
}

/**
 * M5 Post a job (FR-PST-01, FR-PST-02). Visitors log in as an employer and
 * come back here; the API only lets approved employers post.
 */
export default async function PostJobPage() {
  const user = await employerForPosting('/jobs/new');
  if (!user) {
    return (
      <PostJobLayout step={null}>
        <NotEmployerPanel />
      </PostJobLayout>
    );
  }
  const [info, skills] = await Promise.all([getPostingInfo(), getSkills()]);
  return (
    <PostJobLayout step={0}>
      <TaskForm info={info} skills={skills} task={null} />
    </PostJobLayout>
  );
}
