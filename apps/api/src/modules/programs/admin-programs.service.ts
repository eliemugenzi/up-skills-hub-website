import { HttpStatus, Injectable } from '@nestjs/common';
import {
  type AdminInternship,
  type AdminProgram,
  type AdminProgramSummary,
  ErrorCode,
  INTERNSHIP_TRACKS,
  suggestProgramCode,
  type InternshipInputParsed,
  isPdf,
  type MoveDirection,
  OUTLINE_UPLOAD,
  PROGRAM_NAME_MAX,
  PROGRAM_SLUG_MAX,
  type ProgramInputParsed,
  type PublicSiteContent,
  slugFrom,
  type TrainingCategory,
} from '@up-skills-hub/shared';
import { DataSource, type EntityManager, In } from 'typeorm';
import { ApiException } from '../../common/exceptions/api.exception';
import { AuditService } from '../audit/audit.service';
import {
  checkContentImage,
  notFound,
  storeContentImage,
  swapPosition,
  type UploadedImage,
} from '../content/content.service';
import { INTERNSHIP_KEY, SiteSectionRow } from '../content/site-section.entity';
import { StorageService } from '../storage/storage.service';
import { InternshipLevel, Program, ProgramOption } from './program.entity';

type InternshipContent = PublicSiteContent['internship'];

const invalid = (path: (string | number)[], message: string) =>
  new ApiException(HttpStatus.BAD_REQUEST, ErrorCode.VALIDATION_FAILED, message, [
    { path, message },
  ]);

/**
 * AD5 Programs (FR-ADM-03). Admins add (as hidden drafts), edit, duplicate,
 * publish, reorder within a category and delete training programs, and edit
 * the Academic Internship with its page texts. Rules:
 * - a program or option someone registered or enrolled for is never deleted
 *   (unpublish the program, hide the option);
 * - the slug (web address) is fixed once the program has been published;
 * - the internship keeps at least as many stages as the furthest intern has
 *   reached.
 * Every change is audited.
 */
@Injectable()
export class AdminProgramsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
    private readonly storage: StorageService,
  ) {}

  async list(): Promise<AdminProgramSummary[]> {
    const [programs, usage] = await Promise.all([
      this.dataSource.getRepository(Program).find({
        relations: { options: true },
        order: { sortOrder: 'ASC', number: 'ASC' },
      }),
      this.usage(),
    ]);
    return programs.map((program) => {
      const used = usage.get(program.id) ?? { enrolled: 0, registered: 0 };
      return {
        id: program.id,
        kind: program.kind,
        number: program.number,
        slug: program.slug,
        code: program.code,
        levelCodes: levelCodesOf(program),
        name: program.name,
        category: program.category,
        fee: program.fee,
        paymentFrequency: program.paymentFrequency,
        duration:
          program.durationValue !== null && program.durationUnit !== null
            ? { value: program.durationValue, unit: program.durationUnit }
            : null,
        modes: program.modes,
        published: program.isPublished,
        enrolled: used.enrolled,
        deletable: program.kind === 'TRAINING' && used.enrolled + used.registered === 0,
      };
    });
  }

  async get(id: string): Promise<AdminProgram> {
    const program = await this.dataSource
      .getRepository(Program)
      .findOne({ where: { id }, relations: { options: true } });
    if (!program || program.kind !== 'TRAINING') throw notFound('This program was not found.');
    const [usage, optionsInUse] = await Promise.all([
      this.usage([id]),
      this.optionsInUse((program.options ?? []).map((option) => option.id)),
    ]);
    const used = usage.get(id) ?? { enrolled: 0, registered: 0 };
    const codeLocked = program.code
      ? await codeInUse(this.dataSource.manager, program.code)
      : false;
    return toAdminProgram(program, used.enrolled + used.registered === 0, optionsInUse, codeLocked);
  }

  /** A new program starts hidden, numbered after the last one. */
  async create(input: ProgramInputParsed, actorId: string): Promise<AdminProgram> {
    const id = await this.dataSource.transaction(async (manager) => {
      await manager.query('LOCK TABLE "programs" IN SHARE ROW EXCLUSIVE MODE');
      await this.checkSlugFree(manager, input.slug);
      const code = await this.codeOrNew(manager, input.name, input.code, input.options, null);
      await this.checkCodes(manager, code, input.options, null);
      const { number, sortOrder } = await this.nextPosition(manager);
      const repo = manager.getRepository(Program);
      const saved = await repo.save(
        repo.create({
          ...programFields(input),
          kind: 'TRAINING',
          slug: input.slug,
          code,
          number,
          sortOrder,
          isPublished: false,
          slugLockedAt: null,
        }),
      );
      await this.syncOptions(manager, saved, input.options);
      await this.record(manager, actorId, 'program.create', saved);
      return saved.id;
    });
    return this.get(id);
  }

  async update(id: string, input: ProgramInputParsed, actorId: string): Promise<AdminProgram> {
    await this.dataSource.transaction(async (manager) => {
      const program = await this.lockTraining(manager, id);
      const slug = program.slugLockedAt ? program.slug : input.slug;
      if (slug !== program.slug) await this.checkSlugFree(manager, slug, id);
      // FR-ID-06: a code already in an issued ID never changes.
      const code =
        program.code && (await codeInUse(manager, program.code))
          ? program.code
          : await this.codeOrNew(manager, input.name, input.code, input.options, id);
      await this.checkCodes(manager, code, input.options, id);
      // Moving to another category puts the program at the end of it.
      const sortOrder =
        input.category === program.category
          ? program.sortOrder
          : (await this.nextPosition(manager)).sortOrder;
      await manager
        .getRepository(Program)
        .update(id, { ...programFields(input), slug, code, sortOrder });
      await this.syncOptions(manager, program, input.options);
      await this.record(manager, actorId, 'program.update', program, {
        ...(slug !== program.slug ? { slug: { from: program.slug, to: slug } } : {}),
        ...(code !== program.code ? { code: { from: program.code, to: code } } : {}),
      });
    });
    return this.get(id);
  }

  /** A hidden copy, named "… (copy)", with its own slug and number. */
  async duplicate(id: string, actorId: string): Promise<AdminProgram> {
    const copyId = await this.dataSource.transaction(async (manager) => {
      await manager.query('LOCK TABLE "programs" IN SHARE ROW EXCLUSIVE MODE');
      const source = await manager
        .getRepository(Program)
        .findOne({ where: { id }, relations: { options: true } });
      if (!source || source.kind !== 'TRAINING') throw notFound('This program was not found.');
      const slug = await this.freeSlug(manager, `${source.slug}-copy`);
      const { number, sortOrder } = await this.nextPosition(manager);
      const {
        id: _id,
        createdAt: _created,
        updatedAt: _updated,
        options,
        internshipLevels: _levels,
        ...columns
      } = source;
      const repo = manager.getRepository(Program);
      const copy = await repo.save(
        repo.create({
          ...columns,
          name: `${source.name} (copy)`.slice(0, PROGRAM_NAME_MAX),
          slug,
          // Codes are unique: the copy gets the next free one for its name.
          code: await this.codeOrNew(
            manager,
            source.name,
            null,
            options?.length
              ? {
                  kind: source.optionsKind ?? 'EXAMS',
                  items: options.map((option) => ({ code: option.code })),
                }
              : null,
            null,
          ),
          number,
          sortOrder,
          isPublished: false,
          slugLockedAt: null,
        }),
      );
      const optionRepo = manager.getRepository(ProgramOption);
      for (const option of options ?? []) {
        await optionRepo.save(
          optionRepo.create({
            programId: copy.id,
            slug: await this.freeOptionSlug(manager, `${slug}-${slugFrom(option.label)}`),
            label: option.label,
            code: option.code,
            visible: option.visible,
            sortOrder: option.sortOrder,
          }),
        );
      }
      await this.record(manager, actorId, 'program.duplicate', copy, { from: source.slug });
      return copy.id;
    });
    return this.get(copyId);
  }

  /** Publishing for the first time fixes the slug. */
  async setPublished(id: string, published: boolean, actorId: string): Promise<AdminProgram> {
    await this.dataSource.transaction(async (manager) => {
      const program = await this.lockTraining(manager, id);
      if (program.isPublished === published) return;
      await manager.getRepository(Program).update(id, {
        isPublished: published,
        ...(published && !program.slugLockedAt ? { slugLockedAt: new Date() } : {}),
      });
      await this.record(
        manager,
        actorId,
        published ? 'program.publish' : 'program.unpublish',
        program,
      );
    });
    return this.get(id);
  }

  /** Moves within the program's category. */
  async move(
    id: string,
    direction: MoveDirection,
    actorId: string,
  ): Promise<AdminProgramSummary[]> {
    await this.dataSource.transaction(async (manager) => {
      const program = await this.lockTraining(manager, id);
      await swapPosition(manager, Program, program, direction, { category: program.category });
      await this.record(manager, actorId, 'program.move', program, { direction });
    });
    return this.list();
  }

  /** Only a program nobody registered or enrolled for. */
  async delete(id: string, actorId: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const program = await this.lockTraining(manager, id);
      const used = (await this.usage([id], manager)).get(id);
      if (used && used.enrolled + used.registered > 0) {
        throw new ApiException(
          HttpStatus.CONFLICT,
          ErrorCode.CONFLICT,
          'People registered for this program, so it cannot be deleted. Unpublish it instead.',
        );
      }
      await manager.getRepository(Program).delete(id);
      await this.record(manager, actorId, 'program.delete', program);
    });
  }

  /** The course outline (PDF, at most 5 MB); replaces the current one. */
  async setOutline(
    id: string,
    file: UploadedImage | undefined,
    actorId: string,
  ): Promise<AdminProgram> {
    if (!file || file.size === 0) throw invalid(['outline'], 'Choose a PDF file.');
    if (!isPdf(new Uint8Array(file.buffer.subarray(0, 5)))) {
      throw invalid(['outline'], 'Upload a PDF file.');
    }
    if (file.size > OUTLINE_UPLOAD.maxBytes) {
      throw invalid(['outline'], 'The PDF is larger than 5 MB.');
    }
    await this.get(id);
    const url = await storeContentImage(this.storage, 'programs', {
      buffer: file.buffer,
      contentType: OUTLINE_UPLOAD.mimeType,
      extension: 'pdf',
    });
    await this.dataSource.transaction(async (manager) => {
      const program = await this.lockTraining(manager, id);
      await manager.getRepository(Program).update(id, {
        outlinePdfUrl: url,
        outlineName: outlineName(file.originalname),
        outlineSize: file.size,
        outlineUploadedAt: new Date(),
      });
      await this.record(manager, actorId, 'program.outline', program, { size: file.size });
    });
    return this.get(id);
  }

  async removeOutline(id: string, actorId: string): Promise<AdminProgram> {
    await this.dataSource.transaction(async (manager) => {
      const program = await this.lockTraining(manager, id);
      if (!program.outlinePdfUrl) return;
      await manager.getRepository(Program).update(id, {
        outlinePdfUrl: null,
        outlineName: null,
        outlineSize: null,
        outlineUploadedAt: null,
      });
      await this.record(manager, actorId, 'program.outline.remove', program);
    });
    return this.get(id);
  }

  async setImage(id: string, file: UploadedImage | undefined, actorId: string) {
    const image = checkContentImage(file, 'image');
    await this.get(id);
    const imageUrl = await storeContentImage(this.storage, 'programs', image);
    await this.dataSource.transaction(async (manager) => {
      const program = await this.lockTraining(manager, id);
      await manager.getRepository(Program).update(id, { imageUrl });
      await this.record(manager, actorId, 'program.image', program);
    });
    return this.get(id);
  }

  // Academic Internship

  async internship(): Promise<AdminInternship> {
    const program = await this.dataSource.getRepository(Program).findOne({
      where: { kind: 'INTERNSHIP' },
      relations: { internshipLevels: true },
    });
    if (!program) throw notFound('The internship program was not found.');
    const [row, stage] = await Promise.all([
      this.internshipRow(this.dataSource.manager),
      this.highestStage(this.dataSource.manager, program.id),
    ]);
    const content = row.value as InternshipContent;
    return {
      id: program.id,
      slug: program.slug,
      published: program.isPublished,
      name: program.name,
      shortDescription: program.shortDescription,
      durationNote: program.durationNote ?? '',
      levels: (program.internshipLevels ?? [])
        .toSorted((a, b) => a.sortOrder - b.sortOrder)
        .map(({ level, duration, programFee, mentorshipFee, requirements }) => ({
          level,
          duration,
          programFee,
          mentorshipFee,
          requirements,
        })),
      intro: content.intro,
      steps: content.steps,
      areas: content.areas,
      registrationFee: content.registrationFee,
      highestStage: stage,
    };
  }

  async updateInternship(input: InternshipInputParsed, actorId: string): Promise<AdminInternship> {
    await this.dataSource.transaction(async (manager) => {
      const program = await manager
        .getRepository(Program)
        .findOne({ where: { kind: 'INTERNSHIP' }, lock: { mode: 'pessimistic_write' } });
      if (!program) throw notFound('The internship program was not found.');
      const stage = await this.highestStage(manager, program.id);
      if (stage !== null && input.steps.length < stage) {
        throw invalid(
          ['steps'],
          `An intern is at stage ${stage}, so keep at least ${stage} stages.`,
        );
      }
      await manager.getRepository(Program).update(program.id, {
        name: input.name,
        shortDescription: input.shortDescription,
        durationNote: input.durationNote || null,
      });
      const levels = manager.getRepository(InternshipLevel);
      await levels.delete({ programId: program.id });
      await levels.save(
        input.levels.map((level, index) =>
          levels.create({ ...level, programId: program.id, sortOrder: index }),
        ),
      );
      const row = await this.internshipRow(manager, true);
      await manager.getRepository(SiteSectionRow).save(
        Object.assign(row, {
          value: {
            ...(row.value as InternshipContent),
            intro: input.intro,
            steps: input.steps,
            areas: input.areas,
          },
          updatedById: actorId,
        }),
      );
      await this.record(manager, actorId, 'internship.update', program, {
        levels: input.levels.length,
        steps: input.steps.length,
      });
    });
    return this.internship();
  }

  // Helpers

  /** Enrolments and registration choices per program. */
  private async usage(ids?: string[], manager: EntityManager = this.dataSource.manager) {
    const where = ids ? 'WHERE program_id = ANY($1)' : '';
    const params = ids ? [ids] : [];
    const [enrolled, registered] = await Promise.all([
      manager.query<{ id: string; n: number }[]>(
        `SELECT program_id AS id, count(*)::int AS n FROM enrolments ${where} GROUP BY program_id`,
        params,
      ),
      manager.query<{ id: string; n: number }[]>(
        `SELECT program_id AS id, count(*)::int AS n FROM registration_choices ${where}
         GROUP BY program_id`,
        params,
      ),
    ]);
    const usage = new Map<string, { enrolled: number; registered: number }>();
    for (const row of enrolled) usage.set(row.id, { enrolled: row.n, registered: 0 });
    for (const row of registered) {
      usage.set(row.id, { enrolled: usage.get(row.id)?.enrolled ?? 0, registered: row.n });
    }
    return usage;
  }

  private async optionsInUse(
    ids: string[],
    manager: EntityManager = this.dataSource.manager,
  ): Promise<Set<string>> {
    if (ids.length === 0) return new Set();
    const rows = await manager.query<{ id: string }[]>(
      `SELECT program_option_id AS id FROM enrolments WHERE program_option_id = ANY($1)
       UNION SELECT program_option_id FROM registration_choices WHERE program_option_id = ANY($1)`,
      [ids],
    );
    return new Set(rows.map((row) => row.id));
  }

  /**
   * Makes the program's options match the form: existing ones are renamed,
   * shown or hidden and reordered; new ones get a slug; removed ones are
   * deleted unless someone registered for them.
   */
  private async syncOptions(
    manager: EntityManager,
    program: Program,
    options: ProgramInputParsed['options'],
  ): Promise<void> {
    const repo = manager.getRepository(ProgramOption);
    const current = await repo.findBy({ programId: program.id });
    const items = options?.items ?? [];
    const keep = new Set(items.flatMap((item) => (item.id ? [item.id] : [])));
    for (const [index, item] of items.entries()) {
      if (item.id && !current.some((option) => option.id === item.id)) {
        throw invalid(['options', 'items', index], 'This option does not belong to the program.');
      }
    }
    const removed = current.filter((option) => !keep.has(option.id));
    const inUse = await this.optionsInUse(
      removed.map((option) => option.id),
      manager,
    );
    const blocked = removed.find((option) => inUse.has(option.id));
    if (blocked) {
      throw invalid(
        ['options'],
        `People registered for ${blocked.label}, so it cannot be removed. Hide it instead.`,
      );
    }
    if (removed.length) await repo.delete({ id: In(removed.map((option) => option.id)) });
    for (const [index, item] of items.entries()) {
      if (item.id) {
        const existing = current.find((option) => option.id === item.id)!;
        const code =
          existing.code && (await codeInUse(manager, existing.code))
            ? existing.code
            : (item.code ?? null);
        await repo.update(item.id, {
          label: item.label,
          code,
          visible: item.visible,
          sortOrder: index,
        });
      } else {
        await repo.save(
          repo.create({
            programId: program.id,
            slug: await this.freeOptionSlug(manager, `${program.slug}-${slugFrom(item.label)}`),
            label: item.label,
            code: item.code ?? null,
            visible: item.visible,
            sortOrder: index,
          }),
        );
      }
    }
  }

  /**
   * FR-ID-06: a program code is unique among programs and differs from the
   * internship area codes and other programs' language level codes (EN, FR),
   * so every ID series names one thing. Level codes may repeat across
   * programs (EN is English at every level).
   */
  /**
   * FR-ID-06: the code typed, or one made from the name (Frontend Development
   * → FD, the next free one if taken). None when every language level has
   * its own code (English & French A1–A2), as IDs then use the level's code.
   */
  private async codeOrNew(
    manager: EntityManager,
    name: string,
    code: string | null,
    options: { kind: string; items: { code?: string | null }[] } | null,
    exceptId: string | null,
  ): Promise<string | null> {
    if (code) return code;
    if (options?.kind === 'LEVELS' && options.items.every((item) => item.code)) return null;
    const programs = await manager
      .getRepository(Program)
      .find({ relations: { options: true }, select: { id: true, code: true } });
    const taken = programs
      .filter((program) => program.id !== exceptId)
      .flatMap((program) => [program.code, ...(program.options ?? []).map((o) => o.code)])
      .filter((value): value is string => Boolean(value));
    return suggestProgramCode(name, taken);
  }

  private async checkCodes(
    manager: EntityManager,
    code: string | null,
    options: ProgramInputParsed['options'],
    exceptId: string | null,
  ): Promise<void> {
    const others = await manager
      .getRepository(Program)
      .find({ relations: { options: true }, select: { id: true, name: true, code: true } });
    const rest = others.filter((program) => program.id !== exceptId);
    const reserved = new Map<string, string>(
      INTERNSHIP_TRACKS.map((track) => [track, 'an internship area']),
    );
    const levelCodes = new Map<string, string>();
    for (const program of rest) {
      if (program.code) reserved.set(program.code, program.name);
      for (const option of program.options ?? []) {
        if (option.code) levelCodes.set(option.code, `${program.name} levels`);
      }
    }
    if (code) {
      const owner = reserved.get(code) ?? levelCodes.get(code);
      if (owner) throw codeTaken(['code'], code, owner);
    }
    for (const [index, item] of (options?.items ?? []).entries()) {
      const owner = item.code ? reserved.get(item.code) : undefined;
      if (item.code && (owner || item.code === code)) {
        throw codeTaken(['options', 'items', index, 'code'], item.code, owner ?? 'this program');
      }
    }
  }

  private async checkSlugFree(manager: EntityManager, slug: string, exceptId?: string) {
    const taken = await manager.getRepository(Program).findOneBy({ slug });
    if (taken && taken.id !== exceptId) {
      throw invalid(['slug'], 'Another program already uses this web address.');
    }
  }

  private async freeSlug(manager: EntityManager, base: string): Promise<string> {
    const stem = base.slice(0, PROGRAM_SLUG_MAX - 4).replace(/-+$/, '');
    for (let n = 1; ; n++) {
      const slug = n === 1 ? stem : `${stem}-${n}`;
      if (!(await manager.getRepository(Program).existsBy({ slug }))) return slug;
    }
  }

  private async freeOptionSlug(manager: EntityManager, base: string): Promise<string> {
    const stem =
      slugFrom(base)
        .slice(0, PROGRAM_SLUG_MAX - 4)
        .replace(/-+$/, '') || 'option';
    for (let n = 1; ; n++) {
      const slug = n === 1 ? stem : `${stem}-${n}`;
      if (!(await manager.getRepository(ProgramOption).existsBy({ slug }))) return slug;
    }
  }

  /** The next free number, and a place at the end of the list. */
  private async nextPosition(manager: EntityManager) {
    const [row] = await manager.query<{ number: number; sort: number }[]>(
      `SELECT COALESCE(MAX(number), 0) + 1 AS number, COALESCE(MAX(sort_order), 0) + 1 AS sort
       FROM programs`,
    );
    return { number: row!.number, sortOrder: row!.sort };
  }

  private async lockTraining(manager: EntityManager, id: string): Promise<Program> {
    const program = await manager
      .getRepository(Program)
      .findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
    if (!program || program.kind !== 'TRAINING') throw notFound('This program was not found.');
    return program;
  }

  private async internshipRow(manager: EntityManager, lock = false): Promise<SiteSectionRow> {
    const row = await manager.getRepository(SiteSectionRow).findOne({
      where: { key: INTERNSHIP_KEY },
      ...(lock ? { lock: { mode: 'pessimistic_write' as const } } : {}),
    });
    if (!row) {
      // Only possible if the ProgramAdmin migration did not run.
      throw new ApiException(
        HttpStatus.INTERNAL_SERVER_ERROR,
        ErrorCode.INTERNAL_ERROR,
        'The Internship page content is missing.',
      );
    }
    return row;
  }

  private async highestStage(manager: EntityManager, programId: string): Promise<number | null> {
    const [row] = await manager.query<{ stage: number | null }[]>(
      `SELECT MAX(stage) AS stage FROM enrolments WHERE program_id = $1`,
      [programId],
    );
    return row?.stage ?? null;
  }

  private record(
    manager: EntityManager,
    actorId: string,
    action: string,
    program: Program,
    extra: Record<string, unknown> = {},
  ) {
    return this.audit.record(
      {
        actorId,
        action,
        entity: 'program',
        entityId: program.id,
        metadata: { slug: program.slug, name: program.name, ...extra },
      },
      manager,
    );
  }
}

function programFields(input: ProgramInputParsed): Partial<Program> {
  return {
    name: input.name,
    category: input.category as TrainingCategory,
    icon: input.icon,
    shortDescription: input.shortDescription,
    overview: input.overview || null,
    level: input.level || null,
    fee: input.toBeConfirmed ? null : input.fee,
    paymentFrequency: input.paymentFrequency,
    durationValue: input.toBeConfirmed ? null : (input.duration?.value ?? null),
    durationUnit: input.toBeConfirmed ? null : (input.duration?.unit ?? null),
    modes: input.modes,
    schedule: input.schedule.map((row) => ({
      mode: row.mode,
      days: row.days,
      time: row.time,
      location: row.location || null,
    })),
    startAnytime: input.startAnytime,
    skillsLearned: input.skillsLearned,
    jobs: input.jobs,
    tools: input.tools,
    businessIdeas: input.businessIdeas,
    requirements: input.requirements,
    faqs: input.faqs,
    optionsKind: input.options?.kind ?? null,
  };
}

/** A safe display name for an uploaded outline ("frontend_outline.pdf"). */
function outlineName(original: string | undefined): string {
  const name = (original ?? '')
    .split(/[\\/]/)
    .pop()!
    .replace(/[^\w.\- ()]/g, '_')
    .slice(0, 180);
  return name ? (name.toLowerCase().endsWith('.pdf') ? name : `${name}.pdf`) : 'outline.pdf';
}

/** FR-ID-06: an issued Trainee ID uses the code (certificates join in Phase 4b, PR 3). */
async function codeInUse(manager: EntityManager, code: string): Promise<boolean> {
  const rows: unknown[] = await manager.query(
    `SELECT 1 FROM "trainee_profiles" WHERE "member_id" LIKE $1 LIMIT 1`,
    [`USH-____-TRA-${code}-%`],
  );
  return rows.length > 0;
}

/** FR-ID-06: the codes in IDs when a program has none of its own (EN / FR, ICT / BM / OF). */
function levelCodesOf(program: Program): string[] {
  if (program.code) return [];
  if (program.kind === 'INTERNSHIP') return [...INTERNSHIP_TRACKS];
  const sorted = [...(program.options ?? [])].sort((a, b) => a.sortOrder - b.sortOrder);
  return [...new Set(sorted.flatMap((option) => (option.code ? [option.code] : [])))];
}

function codeTaken(path: (string | number)[], code: string, owner: string): ApiException {
  return new ApiException(
    HttpStatus.CONFLICT,
    ErrorCode.PROGRAM_CODE_TAKEN,
    `${code} is already used by ${owner}.`,
    [{ path, message: `${code} is already used by ${owner}.` }],
  );
}

function toAdminProgram(
  program: Program,
  deletable: boolean,
  optionsInUse: Set<string>,
  codeLocked = false,
): AdminProgram {
  const options = (program.options ?? []).toSorted((a, b) => a.sortOrder - b.sortOrder);
  return {
    id: program.id,
    number: program.number,
    slug: program.slug,
    slugLocked: program.slugLockedAt !== null,
    code: program.code,
    codeLocked,
    published: program.isPublished,
    deletable,
    name: program.name,
    category: program.category as TrainingCategory,
    icon: program.icon,
    shortDescription: program.shortDescription,
    overview: program.overview ?? '',
    level: program.level ?? '',
    fee: program.fee,
    paymentFrequency: program.paymentFrequency ?? 'MONTHLY',
    duration:
      program.durationValue !== null && program.durationUnit !== null
        ? { value: program.durationValue, unit: program.durationUnit }
        : null,
    modes: program.modes,
    schedule: program.schedule.map((row) => ({ ...row, location: row.location ?? '' })),
    startAnytime: program.startAnytime,
    skillsLearned: program.skillsLearned,
    jobs: program.jobs,
    tools: program.tools,
    businessIdeas: program.businessIdeas,
    requirements: program.requirements,
    faqs: program.faqs,
    options:
      program.optionsKind && options.length
        ? {
            kind: program.optionsKind,
            items: options.map((option) => ({
              id: option.id,
              slug: option.slug,
              label: option.label,
              code: option.code,
              visible: option.visible,
              inUse: optionsInUse.has(option.id),
            })),
          }
        : null,
    outline:
      program.outlinePdfUrl && program.outlineUploadedAt
        ? {
            url: program.outlinePdfUrl,
            name: program.outlineName ?? 'outline.pdf',
            size: program.outlineSize ?? 0,
            uploadedAt: program.outlineUploadedAt.toISOString(),
          }
        : null,
    imageUrl: program.imageUrl,
  };
}
