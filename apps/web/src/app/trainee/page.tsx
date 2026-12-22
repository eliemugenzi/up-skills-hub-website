import { Role } from '@up-skills-hub/shared';
import { Sparkles } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { kigaliToday } from '@/components/admin/registrations/registration-format';
import { DashboardGreeting } from '@/components/dashboard/greeting';
import { InternshipCard } from '@/components/dashboard/home/internship-card';
import { ProgramCard } from '@/components/dashboard/home/program-card';
import { Badge } from '@/components/ui/badge';
import { requireRole } from '@/lib/auth/session';
import { getEnrolmentInfo, getSiteContent } from '@/lib/data/content';
import { getTraineeHome } from '@/lib/data/dashboard-homes';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('DashboardHome');
  return { title: t('metaTrainee'), robots: { index: false, follow: false } };
}

/**
 * AD3 Trainee / AD4 Intern home: their programs (mode, progress, fee,
 * completion badge), the internship stage, their ID, and what is coming.
 */
export default async function TraineeHomePage() {
  await requireRole(Role.TRAINEE);
  const [home, content, enrolment, t] = await Promise.all([
    getTraineeHome(),
    getSiteContent(),
    getEnrolmentInfo(),
    getTranslations('DashboardHome.trainee'),
  ]);
  const today = kigaliToday();
  const stages = content.internship.steps.map((step) => step.title);
  // The internship first for interns; then courses in the order they were added.
  const programs = [...home.programs].sort((a, b) => Number(b.internship) - Number(a.internship));

  return (
    <div className="flex flex-col gap-2xl px-lg py-2xl lg:px-2xl">
      <DashboardGreeting name={home.fullName} />

      <div className="grid items-start gap-lg lg:grid-cols-3">
        <div className="flex flex-col gap-lg lg:col-span-2">
          {programs.length ? (
            programs.map((program) =>
              program.internship ? (
                <InternshipCard
                  key={program.enrolmentId}
                  program={program}
                  campus={enrolment.campus}
                  stages={stages}
                  letterReceived={home.recommendationLetter}
                />
              ) : (
                <ProgramCard
                  key={program.enrolmentId}
                  program={program}
                  campus={enrolment.campus}
                  today={today}
                />
              ),
            )
          ) : (
            <p className="rounded-lg border border-outline bg-surface p-xl text-body-md text-on-surface-variant">
              {t('noPrograms')}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-lg">
          <section className="flex flex-col gap-md rounded-lg border border-outline bg-surface p-lg sm:p-xl">
            <h2 className="text-h4 text-on-surface">{t('account')}</h2>
            <dl className="flex flex-col gap-md">
              <div className="flex flex-col gap-xs">
                <dt className="text-caption text-on-surface-variant">
                  {t('idLabel', { kind: home.kind })}
                </dt>
                <dd>
                  <span className="inline-flex rounded-sm border border-outline bg-surface-alt px-sm py-0.5 font-mono text-label text-on-surface">
                    {home.memberId}
                  </span>
                  <span className="mt-xs block text-caption text-on-surface-variant">
                    {t('idHelp')}
                  </span>
                </dd>
              </div>
              {home.email ? (
                <div className="flex flex-col gap-xs">
                  <dt className="text-caption text-on-surface-variant">{t('email')}</dt>
                  <dd className="text-body-sm break-words text-on-surface">{home.email}</dd>
                </div>
              ) : null}
            </dl>
          </section>

          <section className="flex flex-col gap-md rounded-lg border border-secondary/20 bg-secondary-container p-lg sm:p-xl">
            <div className="flex items-start justify-between gap-md">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-surface text-secondary">
                <Sparkles className="size-5" strokeWidth={1.75} aria-hidden />
              </span>
              <Badge tone="neutral">{t('soonBadge')}</Badge>
            </div>
            <h2 className="text-h4 text-on-secondary-container">{t('soonTitle')}</h2>
            <p className="text-body-sm text-on-secondary-container">{t('soonText')}</p>
          </section>
        </div>
      </div>
    </div>
  );
}
