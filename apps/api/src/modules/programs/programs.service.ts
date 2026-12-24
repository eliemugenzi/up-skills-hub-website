import { type ChoiceLine } from '../mailer/templates';
import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  type CourseMode,
  ErrorCode,
  type Program as ProgramView,
  type RegistrationInput,
} from '@up-skills-hub/shared';
import { In, Repository } from 'typeorm';
import { ApiException } from '../../common/exceptions/api.exception';
import { Program, ProgramOption } from './program.entity';
import { toProgramView } from './program.mapper';

/** One resolved registration choice: the program, an optional option, the mode. */
export interface ResolvedChoice {
  program: Program;
  option: ProgramOption | null;
  /** Null for the internship, which has no onsite/online choice. */
  mode: CourseMode | null;
}

const LANGUAGES = 'LANGUAGES_EXAMS';

/**
 * The program catalogue (FR-CRS-01..03, FR-ADM-03). Public reads only ever
 * see published programs and visible options. Admins edit them in AD5
 * (AdminProgramsService).
 */
@Injectable()
export class ProgramsService {
  constructor(@InjectRepository(Program) private readonly programs: Repository<Program>) {}

  async listPublished(): Promise<ProgramView[]> {
    const programs = await this.programs.find({
      where: { isPublished: true },
      relations: { options: true, internshipLevels: true },
      order: { sortOrder: 'ASC', number: 'ASC' },
    });
    return programs.map(toProgramView);
  }

  async getPublished(slug: string): Promise<ProgramView> {
    const program = await this.programs.findOne({
      where: { slug, isPublished: true },
      relations: { options: true, internshipLevels: true },
    });
    if (!program) {
      throw new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'Program not found.');
    }
    return toProgramView(program);
  }

  /**
   * Checks what an applicant chose against the live catalogue (the form may
   * be older than an Admin change) and returns the rows to store:
   * - each program must be a published training program outside languages,
   *   offered in the chosen mode;
   * - the language choice is a level of a language program (English A1…) or
   *   a whole exam preparation program;
   * - the internship needs the published internship program.
   */
  async resolveChoices(
    input: Pick<
      RegistrationInput,
      'programs' | 'languageSlug' | 'languageMode' | 'academicInternship'
    >,
  ): Promise<ResolvedChoice[]> {
    const issues: { path: (string | number)[]; message: string }[] = [];
    const slugs = input.programs.map((choice) => choice.slug);
    const found = slugs.length
      ? await this.programs.find({ where: { slug: In(slugs), isPublished: true } })
      : [];

    const resolved: ResolvedChoice[] = [];
    input.programs.forEach((choice, index) => {
      const program = found.find((p) => p.slug === choice.slug);
      if (!program || program.kind !== 'TRAINING' || program.category === LANGUAGES) {
        issues.push({
          path: ['programs', index, 'slug'],
          message: 'This program is not available.',
        });
      } else if (!program.modes.includes(choice.mode)) {
        issues.push({
          path: ['programs', index, 'mode'],
          message: `${program.name} is not offered ${choice.mode === 'ONLINE' ? 'online' : 'onsite'}.`,
        });
      } else {
        resolved.push({ program, option: null, mode: choice.mode });
      }
    });

    if (input.languageSlug) {
      const language = await this.resolveLanguage(input.languageSlug);
      const mode = input.languageMode ?? null;
      if (!language) {
        issues.push({ path: ['languageSlug'], message: 'This language course is not available.' });
      } else if (!mode || !language.program.modes.includes(mode)) {
        issues.push({
          path: ['languageMode'],
          message: 'This mode is not offered for this course.',
        });
      } else {
        resolved.push({ ...language, mode });
      }
    }

    if (input.academicInternship) {
      const internship = await this.programs.findOneBy({ kind: 'INTERNSHIP', isPublished: true });
      if (!internship) {
        issues.push({
          path: ['academicInternship'],
          message: 'The internship track is not open at the moment.',
        });
      } else {
        resolved.push({ program: internship, option: null, mode: null });
      }
    }

    if (issues.length) {
      throw new ApiException(
        HttpStatus.BAD_REQUEST,
        ErrorCode.VALIDATION_FAILED,
        'Some choices are no longer available.',
        issues,
      );
    }
    return resolved;
  }

  /**
   * Programs a CSV import row can name (FR-ADM-01): published training
   * programs other than language levels, which need a level and are added
   * one by one. The internship comes from the row's kind instead.
   */
  async importablePrograms(): Promise<{ programs: Program[]; internship: Program | null }> {
    const published = await this.programs.find({
      where: { isPublished: true },
      order: { sortOrder: 'ASC' },
    });
    return {
      programs: published.filter(
        (program) =>
          program.kind === 'TRAINING' &&
          !(program.category === LANGUAGES && program.optionsKind === 'LEVELS'),
      ),
      internship: published.find((program) => program.kind === 'INTERNSHIP') ?? null,
    };
  }

  /** A language level (by option slug) or an exam preparation program (by its own slug). */
  private async resolveLanguage(
    slug: string,
  ): Promise<{ program: Program; option: ProgramOption | null } | null> {
    const option = await this.programs.manager.getRepository(ProgramOption).findOne({
      where: { slug },
      relations: { program: true },
    });
    if (option?.program) {
      const { program } = option;
      const usable =
        option.visible &&
        program.isPublished &&
        program.category === LANGUAGES &&
        program.optionsKind === 'LEVELS';
      return usable ? { program, option } : null;
    }
    const program = await this.programs.findOneBy({ slug, isPublished: true });
    const wholeCourse =
      program?.kind === 'TRAINING' &&
      program.category === LANGUAGES &&
      program.optionsKind !== 'LEVELS';
    return wholeCourse ? { program, option: null } : null;
  }
}

/** How a resolved choice appears in emails ("Microsoft Excel for Business · Onsite · 70,000 RWF"). */
export function choiceLine(choice: ResolvedChoice): ChoiceLine {
  return {
    name: choice.option?.label ?? choice.program.name,
    mode: choice.mode,
    fee: choice.program.fee,
    paymentFrequency: choice.program.paymentFrequency,
  };
}
