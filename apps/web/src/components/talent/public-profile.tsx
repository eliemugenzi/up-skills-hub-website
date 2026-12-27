import { districtName, MemberKind, type PublicProfile } from '@up-skills-hub/shared';
import { ArrowLeft, ExternalLink, GraduationCap, ImageIcon, MapPin } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { Container } from '@/components/ui/section';
import { Stars } from '@/components/ui/stars';
import { HireNowDialog } from './hire-now-dialog';
import { ShareProfileButton } from './share-profile-button';
import { talentProgramLabel } from './talent-program';

const monthYear = new Intl.DateTimeFormat('en-GB', {
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const fullMonth = new Intl.DateTimeFormat('en-GB', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const asDate = (value: string) => new Date(`${value}T12:00:00Z`);

function Panel({ title, id, children }: { title: string; id: string; children: React.ReactNode }) {
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-lg rounded-lg border border-outline bg-surface p-lg lg:p-xl"
    >
      <h2 id={id} className="text-h3 text-on-surface">
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * M2 public profile (FR-PRF-01): who they are, skills with levels,
 * portfolio, completed tasks and reviews (both empty until Phase 4). Never
 * phone, email or the member ID (FR-PRF-02). `hire` null hides Hire Now.
 */
export async function PublicProfileView({
  profile,
  hire,
}: {
  profile: PublicProfile;
  hire: HireAction | null;
}) {
  const t = await getTranslations('Talent.profile');
  const tProgram = await getTranslations('Talent.program');
  const tCard = await getTranslations('Talent.card');
  const program = talentProgramLabel(profile.program, profile.kind, tProgram);
  const district = districtName(profile.district);
  const firstName = profile.fullName.split(/\s+/)[0] ?? profile.fullName;

  return (
    <div className="bg-surface-alt">
      <Container className="flex flex-col gap-lg py-xl lg:gap-xl lg:py-2xl">
        <Link
          href="/talent"
          className="inline-flex min-h-11 items-center gap-sm self-start rounded-sm text-label text-primary hover:underline focus-ring"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
          {t('back')}
        </Link>

        <header className="flex flex-col gap-lg rounded-lg border border-outline bg-surface p-lg sm:flex-row sm:items-center lg:p-xl">
          {/* Checked on every request, so a hidden profile's photo stops at once. */}
          <Avatar name={profile.fullName} src={profile.photoUrl} size="xl" unoptimized />
          <div className="flex min-w-0 flex-1 flex-col gap-sm">
            <h1 className="flex flex-wrap items-center gap-sm text-h2-mobile text-on-surface lg:text-h2">
              {profile.fullName}
              {profile.kind === MemberKind.INTERN ? (
                <Badge tone="growth">{tCard('intern')}</Badge>
              ) : null}
            </h1>
            {profile.headline || district ? (
              <p className="flex flex-wrap items-center gap-x-sm text-body-lg text-on-surface-variant">
                {profile.headline ? <span>{profile.headline}</span> : null}
                {profile.headline && district ? <span aria-hidden>·</span> : null}
                {district ? (
                  <span className="inline-flex items-center gap-xs">
                    <MapPin className="size-4" strokeWidth={1.75} aria-hidden />
                    {district}
                  </span>
                ) : null}
              </p>
            ) : null}
            <p className="flex flex-wrap items-center gap-x-md gap-y-xs text-body-sm text-on-surface-variant">
              {profile.rating ? (
                <span className="inline-flex items-center gap-sm text-on-surface">
                  <Stars value={profile.rating.average} />
                  {t('reviews', {
                    average: profile.rating.average.toFixed(1),
                    count: profile.rating.count,
                  })}
                </span>
              ) : (
                <Badge tone="highlight">{tCard('newTalent')}</Badge>
              )}
              <span>{t('tasks', { count: profile.completedTasks.length })}</span>
            </p>
            {program ? (
              <p>
                <Badge tone="skill" className="inline-flex items-center gap-xs">
                  <GraduationCap className="size-4" strokeWidth={1.75} aria-hidden />
                  {program}
                </Badge>
              </p>
            ) : null}
          </div>
          <div className="flex items-center gap-sm">
            {hire ? <HireNow hire={hire} label={t('hireNow')} name={firstName} /> : null}
            <ShareProfileButton name={profile.fullName} />
          </div>
        </header>

        {/* Skills come first on phones; on desktop they sit in the right column. */}
        <div className="grid gap-lg lg:grid-cols-[1fr_22rem] lg:items-start lg:gap-xl">
          <aside className="flex flex-col gap-lg lg:col-start-2 lg:row-start-1">
            <Panel title={t('skills')} id="profile-skills">
              <ul className="flex flex-wrap gap-sm">
                {profile.skills.map((skill) => (
                  <li key={skill.id}>
                    <Badge tone="skill" className="gap-xs">
                      {skill.name}
                      <span aria-hidden className="text-on-surface-variant">
                        ·
                      </span>
                      <span className="text-on-surface-variant">{t(`level.${skill.level}`)}</span>
                    </Badge>
                  </li>
                ))}
              </ul>
            </Panel>
            {hire ? (
              <section
                aria-labelledby="profile-hire"
                className="hidden flex-col gap-md rounded-lg border border-outline bg-surface p-lg lg:flex lg:p-xl"
              >
                <h2 id="profile-hire" className="text-h4 text-on-surface">
                  {t('hireTitle', { name: firstName })}
                </h2>
                <p className="text-body-sm text-on-surface-variant">
                  {t(hire.kind === 'invite' ? 'hireBodyEmployer' : 'hireBody', { name: firstName })}
                </p>
                <HireNow hire={hire} label={t('hireNow')} name={firstName} fullWidth />
              </section>
            ) : null}
          </aside>
          <div className="flex min-w-0 flex-col gap-lg lg:col-start-1 lg:row-start-1 lg:gap-xl">
            <Panel title={t('about')} id="profile-about">
              <p className="text-body-lg whitespace-pre-line text-on-surface-variant">
                {profile.bio}
              </p>
            </Panel>

            <Panel title={t('portfolio')} id="profile-portfolio">
              {profile.projects.length ? (
                <ul className="grid gap-lg sm:grid-cols-2">
                  {profile.projects.map((project) => (
                    <li
                      key={project.id}
                      className="flex flex-col overflow-hidden rounded-lg border border-outline bg-surface-alt"
                    >
                      {project.images[0] ? (
                        // eslint-disable-next-line @next/next/no-img-element -- checked by the API on every request
                        <img
                          src={project.images[0]}
                          alt={t('projectImage', { title: project.title })}
                          className="aspect-video w-full bg-surface object-cover"
                        />
                      ) : (
                        <div className="flex aspect-video items-center justify-center bg-surface text-outline-strong">
                          <ImageIcon className="size-10" strokeWidth={1.75} aria-hidden />
                        </div>
                      )}
                      <div className="flex flex-1 flex-col gap-sm p-lg">
                        <h3 className="text-h4 text-on-surface">{project.title}</h3>
                        <p className="text-body-sm text-on-surface-variant">
                          {project.description}
                        </p>
                        {project.technologies.length ? (
                          <ul className="flex flex-wrap gap-xs">
                            {project.technologies.map((skill) => (
                              <li key={skill.id}>
                                <Badge>{skill.name}</Badge>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        {project.images.length > 1 ? (
                          <ul className="flex gap-xs">
                            {project.images.slice(1).map((image, index) => (
                              <li key={image}>
                                <a
                                  href={image}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="block rounded-sm focus-ring"
                                >
                                  {/* eslint-disable-next-line @next/next/no-img-element -- checked by the API on every request */}
                                  <img
                                    src={image}
                                    alt={t('projectImageN', {
                                      n: index + 2,
                                      title: project.title,
                                    })}
                                    className="size-14 rounded-sm border border-outline object-cover"
                                  />
                                </a>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </div>
                      {project.link ? (
                        <a
                          href={project.link}
                          target="_blank"
                          rel="noopener noreferrer nofollow"
                          aria-label={t('liveSiteOf', { title: project.title })}
                          className="inline-flex min-h-12 items-center gap-xs border-t border-outline px-lg text-label text-primary hover:underline focus-ring"
                        >
                          {t('liveSite')}
                          <ExternalLink className="size-4" strokeWidth={1.75} aria-hidden />
                        </a>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-body-sm text-on-surface-variant">{t('noPortfolio')}</p>
              )}
            </Panel>

            {profile.completedTasks.length ? (
              <Panel title={t('completedTasks')} id="profile-tasks">
                <ul className="flex flex-col divide-y divide-outline">
                  {profile.completedTasks.map((task) => (
                    <li
                      key={`${task.title}-${task.completedOn}`}
                      className="flex items-center justify-between gap-md py-md"
                    >
                      <div>
                        <p className="text-label text-on-surface">{task.title}</p>
                        <p className="text-body-sm text-on-surface-variant">
                          {task.employer} · {monthYear.format(asDate(task.completedOn))}
                        </p>
                      </div>
                      {task.rating !== null ? (
                        <span className="inline-flex items-center gap-sm text-label">
                          <Stars value={task.rating} />
                          {task.rating.toFixed(1)}
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </Panel>
            ) : null}

            {profile.reviews.length ? (
              <Panel title={t('reviewsTitle')} id="profile-reviews">
                <ul className="flex flex-col gap-md">
                  {profile.reviews.map((review) => (
                    <li
                      key={`${review.employer}-${review.date}`}
                      className="flex flex-col gap-sm rounded-lg border border-outline bg-surface-alt p-lg"
                    >
                      <div className="flex items-center justify-between gap-md">
                        <div className="flex items-center gap-md">
                          <Avatar name={review.employer} src={null} size="sm" />
                          <div>
                            <p className="text-label text-on-surface">{review.employer}</p>
                            <p className="text-caption text-on-surface-variant">
                              {fullMonth.format(asDate(review.date))}
                            </p>
                          </div>
                        </div>
                        <Stars value={review.stars} />
                        <span className="sr-only">{review.stars} / 5</span>
                      </div>
                      {review.comment ? (
                        <p className="text-body-sm text-on-surface-variant">“{review.comment}”</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </Panel>
            ) : null}
          </div>
        </div>
      </Container>
    </div>
  );
}

/**
 * Who sees Hire Now, and what it does (FR-PRF-03): visitors sign in as an
 * employer and come back; signed-in employers invite the trainee to one of
 * their open tasks. Trainees and admins don't see it.
 */
export type HireAction = { kind: 'login'; href: string } | { kind: 'invite'; slug: string };

function HireNow({
  hire,
  label,
  name,
  fullWidth = false,
}: {
  hire: HireAction;
  label: string;
  name: string;
  fullWidth?: boolean;
}) {
  return hire.kind === 'login' ? (
    <ButtonLink href={hire.href} variant="hire" fullWidth={fullWidth}>
      {label}
    </ButtonLink>
  ) : (
    <HireNowDialog slug={hire.slug} name={name} fullWidth={fullWidth} />
  );
}
