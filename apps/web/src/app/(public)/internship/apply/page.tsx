import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ApplicationShell } from '@/components/applications/application-shell';
import { InternshipApplicationForm } from '@/components/applications/internship-application-form';
import { listCourses } from '@/lib/data/content';
import { submitInternshipApplicationAction } from './actions';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('InternshipApplication.meta');
  return { title: t('title'), description: t('description') };
}

/** P6 Internship application (FR-INT-03): a three-step form with CV upload. */
export default async function InternshipApplicationPage() {
  // The preferred-track options are the published courses (SRD §4.3 course areas).
  const tracks = (await listCourses()).map(({ slug, name }) => ({ slug, name }));
  return (
    <ApplicationShell width="form-wide">
      <InternshipApplicationForm tracks={tracks} action={submitInternshipApplicationAction} />
    </ApplicationShell>
  );
}
