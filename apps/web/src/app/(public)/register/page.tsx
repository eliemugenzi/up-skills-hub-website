import { formatRwf } from '@up-skills-hub/shared';
import { Info } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ApplicationShell } from '@/components/applications/application-shell';
import { registrationChoices } from '@/components/applications/registration-choices';
import { RegistrationForm } from '@/components/applications/registration-form';
import { programKeywords } from '@/components/courses/program-search';
import { countryOptions, DEFAULT_COUNTRY } from '@/lib/countries';
import { getEnrolmentInfo, getInternshipProgram, listCourses } from '@/lib/data/content';
import { submitRegistrationAction } from './actions';

type SearchParams = Record<string, string | string[] | undefined>;
type Props = { searchParams: Promise<SearchParams> };

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? '';
}

/**
 * What the link asked for: `?program=<slug>` (a training program, a language
 * level or exam program, or the internship) and/or `?track=internship`.
 * Unknown values are ignored, so an old or mistyped link still opens the form.
 */
async function readPreselection(params: SearchParams) {
  const [courses, internship] = await Promise.all([listCourses(), getInternshipProgram()]);
  const choices = registrationChoices(courses);
  const slug = first(params.program);
  return {
    choices,
    program: choices.programs.find((program) => program.slug === slug) ?? null,
    language: choices.languages.find((language) => language.slug === slug) ?? null,
    internship: first(params.track) === 'internship' || slug === internship.slug,
  };
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const [{ program, language, internship }, t] = await Promise.all([
    searchParams.then(readPreselection),
    getTranslations('Registration.meta'),
  ]);
  const name = program?.name ?? language?.name ?? (internship ? t('internship') : null);
  return name
    ? { title: t('title', { course: name }), description: t('description', { course: name }) }
    : { title: t('generalTitle'), description: t('generalDescription') };
}

/**
 * P4 Registration (FR-CRD-05, FR-INT-03, revised by the client): one form for
 * trainees and interns. "Register" on a program opens it with that program
 * chosen (FR-CRD-03); "Apply for Internship" opens it with the Academic
 * Internship ticked.
 */
export default async function RegistrationPage({ searchParams }: Props) {
  const [{ choices, program, language, internship }, enrolment, t, categories] = await Promise.all([
    searchParams.then(readPreselection),
    getEnrolmentInfo(),
    getTranslations('Registration'),
    getTranslations('CourseCard.categories'),
  ]);

  const programs = choices.programs.map((option) => ({
    slug: option.slug,
    name: option.name,
    category: option.category,
    duration: option.duration,
    fee: option.fee,
    paymentFrequency: option.paymentFrequency,
    modes: option.modes,
    keywords: programKeywords(option, categories(option.category)),
  }));

  return (
    <ApplicationShell
      width="form-wide"
      before={
        <p className="flex items-center gap-md rounded-lg border border-primary/20 bg-primary-container px-lg py-md text-label text-on-primary-container">
          <Info className="size-5 shrink-0 text-primary" strokeWidth={1.75} aria-hidden />
          {t('infoStrip', {
            area: enrolment.area,
            fee: formatRwf(enrolment.registrationFee),
          })}
        </p>
      }
    >
      <RegistrationForm
        programs={programs}
        languages={choices.languages}
        countries={countryOptions()}
        defaultCountry={DEFAULT_COUNTRY}
        initialPrograms={program ? [program.slug] : []}
        initialLanguage={language?.slug ?? ''}
        initialInternship={internship}
        enrolment={enrolment}
        action={submitRegistrationAction}
      />
    </ApplicationShell>
  );
}
