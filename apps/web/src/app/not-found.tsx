import type { Program } from '@up-skills-hub/shared';
import {
  ArrowUpRight,
  BookOpen,
  Briefcase,
  Compass,
  GraduationCap,
  MessageCircle,
} from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { getTranslations } from 'next-intl/server';
import { programKeywords, normalizeSearchText } from '@/components/courses/program-search';
import { formatDuration, formatFee } from '@/components/courses/program-format';
import { LostLearner } from '@/components/errors/illustrations';
import { type Destination, NotFoundSearch } from '@/components/errors/not-found-search';
import { suggestPath } from '@/components/errors/suggest-path';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { listProgramsIfAvailable } from '@/lib/data/content';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('NotFound');
  return { title: t('metaTitle'), robots: { index: false } };
}

/** Public pages a mistyped address can be pointed to. */
const PAGES = [
  '/',
  '/courses',
  '/internship',
  '/services',
  '/success-stories',
  '/about',
  '/contact',
  '/talent',
  '/jobs',
  '/register',
  '/register/employer',
  '/login',
  '/forgot-password',
];

/**
 * S5 404 page, in the public header and footer: what was typed, the closest
 * real page ("Did you mean"), a search over the real programs and main
 * pages, and four signposts.
 */
export default async function NotFound() {
  const [t, card, nav, requestHeaders, programs] = await Promise.all([
    getTranslations('NotFound'),
    getTranslations('CourseCard'),
    getTranslations('Layout.nav'),
    headers(),
    listProgramsIfAvailable(),
  ]);
  const catalogue: Program[] = programs ?? [];
  const courses = catalogue.filter((program) => program.kind === 'TRAINING');

  const missing = requestHeaders.get('x-pathname') ?? '';
  const missingPath = missing.split(/[?#]/)[0] ?? '';
  const host = requestHeaders.get('x-forwarded-host') ?? requestHeaders.get('host') ?? '';
  const suggestion = missingPath
    ? suggestPath(missingPath, [...PAGES, ...courses.map((course) => `/courses/${course.slug}`)])
    : null;

  const page = (
    href: string,
    title: string,
    detail: string,
    kind: Destination['kind'],
  ): Destination => ({
    href,
    title,
    detail,
    kind,
    keywords: normalizeSearchText(`${title} ${detail} ${href.replace(/[/-]/g, ' ')}`),
  });
  const destinations: Destination[] = [
    ...catalogue.map((program): Destination =>
      program.kind === 'TRAINING'
        ? {
            href: `/courses/${program.slug}`,
            title: `${program.name} · ${formatFee(card, program.fee, program.paymentFrequency)}`,
            detail: `${formatDuration(card, program.duration)} · ${program.shortDescription}`,
            kind: 'PROGRAM',
            keywords: programKeywords(program, card(`categories.${program.category}`)),
          }
        : {
            href: '/internship',
            title: program.name,
            detail: t('destinations.internship'),
            kind: 'INTERNSHIP',
            keywords: normalizeSearchText(
              `${programKeywords(program, nav('internship'))} internship`,
            ),
          },
    ),
    page('/talent', t('destinations.talentTitle'), t('destinations.talent'), 'MARKETPLACE'),
    page('/jobs', t('destinations.jobsTitle'), t('destinations.jobs'), 'MARKETPLACE'),
    page('/services', nav('services'), t('destinations.services'), 'PAGE'),
    page('/success-stories', nav('stories'), t('destinations.stories'), 'PAGE'),
    page('/about', nav('about'), t('destinations.about'), 'PAGE'),
    page('/contact', nav('contact'), t('destinations.contact'), 'PAGE'),
  ];

  const signposts = [
    {
      href: '/courses',
      icon: BookOpen,
      tile: 'bg-primary-container text-primary',
      title: nav('courses'),
      detail: courses.length
        ? t('signposts.programs', { count: courses.length })
        : t('signposts.programsAny'),
    },
    {
      href: '/internship',
      icon: GraduationCap,
      tile: 'bg-accent-container text-accent',
      title: nav('internship'),
      detail: t('signposts.internship'),
    },
    {
      href: '/talent',
      icon: Briefcase,
      tile: 'bg-success-container text-success',
      title: nav('marketplace'),
      detail: t('signposts.marketplace'),
    },
    {
      href: '/contact',
      icon: MessageCircle,
      tile: 'bg-warning-container text-warning',
      title: nav('contact'),
      detail: t('signposts.contact'),
    },
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main id="main" className="flex-1 bg-surface-alt py-3xl lg:py-4xl">
        <div className="mx-auto flex max-w-content flex-col items-center px-lg text-center sm:px-xl">
          <p
            className="mb-xl flex items-center justify-center gap-sm select-none sm:gap-md"
            aria-hidden
          >
            <span className="text-display-mobile leading-none text-on-surface sm:text-display">
              4
            </span>
            <LostLearner className="size-16 shrink-0 sm:size-24" />
            <span className="text-display-mobile leading-none text-on-surface sm:text-display">
              4
            </span>
          </p>
          <h1 className="mb-sm text-h1-mobile text-balance text-on-surface lg:text-h1">
            {t('title')}
          </h1>
          <p className="mb-lg max-w-prose text-body-lg text-on-surface-variant">{t('body')}</p>

          {missingPath && (
            <div className="mb-2xl flex flex-wrap items-center justify-center gap-sm">
              <span className="inline-flex max-w-full items-center gap-xs rounded-full border border-outline bg-surface px-md py-xs text-body-sm text-on-surface-variant">
                <Compass className="size-3.5 shrink-0 text-accent" strokeWidth={1.75} aria-hidden />
                <span className="sr-only">{t('typed')}</span>
                <span className="truncate">{`${host}${missingPath}`}</span>
              </span>
              {suggestion && (
                <span className="text-body-sm text-on-surface-variant">
                  {t.rich('didYouMean', {
                    link: () => (
                      <Link
                        href={suggestion}
                        className="rounded-sm text-label text-primary underline underline-offset-4 hover:text-primary-hover focus-ring"
                      >
                        {suggestion}
                      </Link>
                    ),
                  })}
                </span>
              )}
            </div>
          )}

          <NotFoundSearch destinations={destinations} />

          <svg
            viewBox="0 0 960 96"
            fill="none"
            aria-hidden
            className="mt-xs hidden h-24 w-full max-w-content stroke-accent lg:block"
          >
            <g strokeWidth="2.5" strokeLinecap="round" strokeDasharray="6 6">
              <path d="M 480 4 C 480 40, 260 22, 260 56 C 260 80, 120 58, 120 92" />
              <path d="M 480 4 C 480 48, 360 52, 360 92" />
              <path d="M 480 4 C 480 48, 600 52, 600 92" />
              <path d="M 480 4 C 480 40, 700 22, 700 56 C 700 80, 840 58, 840 92" />
            </g>
            <g className="fill-accent" stroke="none">
              {[480, 120, 360, 600, 840].map((x) => (
                <circle key={x} cx={x} cy={x === 480 ? 4 : 92} r="4" />
              ))}
            </g>
          </svg>

          <nav
            aria-label={t('signposts.label')}
            className="mt-2xl grid w-full grid-cols-1 gap-lg text-left sm:grid-cols-2 lg:mt-0 lg:grid-cols-4"
          >
            {signposts.map(({ href, icon: Icon, tile, title, detail }) => (
              <Link
                key={href}
                href={href}
                className="group flex flex-col gap-md rounded-xl border border-outline bg-surface p-xl transition hover:border-accent hover:shadow-card-hover focus-ring motion-safe:hover:-translate-y-1"
              >
                <span className={`flex size-11 items-center justify-center rounded-md ${tile}`}>
                  <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                </span>
                <span>
                  <span className="flex items-start justify-between gap-xs">
                    <span className="text-h4 text-on-surface">{title}</span>
                    <ArrowUpRight
                      className="mt-xs size-4 shrink-0 text-on-surface-variant group-hover:text-primary"
                      strokeWidth={1.75}
                      aria-hidden
                    />
                  </span>
                  <span className="mt-xs block text-body-sm text-on-surface-variant">{detail}</span>
                </span>
              </Link>
            ))}
          </nav>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
