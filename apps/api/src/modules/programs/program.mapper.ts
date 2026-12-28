import {
  type Course,
  type CourseCategory,
  type InternshipProgram,
  type Program as ProgramView,
} from '@up-skills-hub/shared';
import { InternshipLevel, Program, ProgramOption } from './program.entity';

const bySortOrder = <T extends { sortOrder: number }>(items: T[] = []) =>
  items.toSorted((a, b) => a.sortOrder - b.sortOrder);

/**
 * The public shape of a program (programSchema in packages/shared). Needs the
 * program loaded with its `options` and `internshipLevels`.
 */
export function toProgramView(program: Program): ProgramView {
  if (program.kind === 'INTERNSHIP') {
    return {
      kind: 'INTERNSHIP',
      number: program.number,
      slug: program.slug,
      name: program.name,
      category: 'ACADEMIC_INTERNSHIP',
      icon: program.icon,
      shortDescription: program.shortDescription,
      durationNote: program.durationNote ?? '',
      levels: bySortOrder(program.internshipLevels).map((level) => ({
        level: level.level,
        duration: level.duration,
        programFee: level.programFee,
        mentorshipFee: level.mentorshipFee,
        requirements: level.requirements,
      })),
    };
  }
  // Hidden options (AD5) stay on past registrations but are not offered.
  const options = bySortOrder(program.options).filter((option) => option.visible !== false);
  return {
    kind: 'TRAINING',
    number: program.number,
    slug: program.slug,
    code: program.code,
    name: program.name,
    category: program.category as Exclude<CourseCategory, 'ACADEMIC_INTERNSHIP'>,
    icon: program.icon,
    shortDescription: program.shortDescription,
    overview: program.overview ?? '',
    skillsLearned: program.skillsLearned,
    jobs: program.jobs,
    tools: program.tools,
    businessIdeas: program.businessIdeas,
    duration:
      program.durationValue !== null && program.durationUnit !== null
        ? { value: program.durationValue, unit: program.durationUnit }
        : null,
    fee: program.fee,
    paymentFrequency: program.paymentFrequency ?? 'MONTHLY',
    options:
      program.optionsKind && options.length
        ? {
            kind: program.optionsKind,
            items: options.map((option) => ({
              slug: option.slug,
              label: option.label,
              code: option.code,
            })),
          }
        : null,
    level: program.level ?? '',
    modes: program.modes,
    schedule: program.schedule,
    requirements: program.requirements,
    faqs: program.faqs,
    outlinePdfUrl: program.outlinePdfUrl,
    imageUrl: program.imageUrl,
    startAnytime: program.startAnytime,
  };
}

/** The columns of a program from a catalogue entry (seed data or, later, the Admin form). */
export function programColumns(view: ProgramView, sortOrder = view.number): Partial<Program> {
  const shared = {
    kind: view.kind,
    number: view.number,
    slug: view.slug,
    name: view.name,
    category: view.category,
    icon: view.icon,
    shortDescription: view.shortDescription,
    sortOrder,
  };
  if (view.kind === 'INTERNSHIP') {
    return {
      ...shared,
      overview: null,
      durationValue: null,
      durationUnit: null,
      durationNote: view.durationNote,
      fee: null,
      paymentFrequency: null,
      optionsKind: null,
      level: null,
      modes: [],
      schedule: [],
      skillsLearned: [],
      jobs: [],
      tools: [],
      businessIdeas: [],
      requirements: [],
      faqs: [],
      outlinePdfUrl: null,
      imageUrl: null,
      startAnytime: true,
    };
  }
  const course: Course = view;
  return {
    ...shared,
    code: course.code ?? null,
    overview: course.overview,
    durationValue: course.duration?.value ?? null,
    durationUnit: course.duration?.unit ?? null,
    durationNote: null,
    fee: course.fee,
    paymentFrequency: course.paymentFrequency,
    optionsKind: course.options?.kind ?? null,
    level: course.level,
    modes: course.modes,
    schedule: course.schedule,
    skillsLearned: course.skillsLearned,
    jobs: course.jobs,
    tools: course.tools,
    businessIdeas: course.businessIdeas,
    requirements: course.requirements,
    faqs: course.faqs,
    outlinePdfUrl: course.outlinePdfUrl,
    imageUrl: course.imageUrl,
    startAnytime: course.startAnytime,
  };
}

export function optionRows(
  view: ProgramView,
): Pick<ProgramOption, 'slug' | 'label' | 'code' | 'sortOrder'>[] {
  if (view.kind !== 'TRAINING' || !view.options) return [];
  return view.options.items.map((item, index) => ({
    slug: item.slug,
    label: item.label,
    code: item.code ?? null,
    sortOrder: index,
  }));
}

export function levelRows(
  view: ProgramView,
): Omit<InternshipLevel, 'id' | 'createdAt' | 'updatedAt' | 'programId' | 'program'>[] {
  if (view.kind !== 'INTERNSHIP') return [];
  return (view as InternshipProgram).levels.map((level, index) => ({ ...level, sortOrder: index }));
}
