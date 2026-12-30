import { randomUUID } from 'node:crypto';
import { type Readable } from 'node:stream';
import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import {
  type CancelRegistrationInput,
  type EnrolFromRegistrationInput,
  type EnrolFromRegistrationResponse,
  ErrorCode,
  MemberKind,
  type RecordRegistrationPaymentInput,
  type RegistrationCounts,
  type RegistrationDetail,
  type RegistrationFileField,
  type RegistrationInput,
  type RegistrationListQuery,
  RegistrationStatus,
  type RegistrationSummary,
  Role,
  UserStatus,
  toInternationalPhone,
} from '@up-skills-hub/shared';
import { DataSource, type EntityManager, Repository } from 'typeorm';
import { ApiException } from '../../common/exceptions/api.exception';
import { type Env } from '../../config/env';
import { AuditService } from '../audit/audit.service';
import { generatePassword, hashPassword } from '../auth/crypto';
import { MailerService } from '../mailer/mailer.service';
import {
  newRegistrationEmail,
  programsAddedEmail,
  registrationReceivedEmail,
  traineeAccountEmail,
} from '../mailer/templates';
import { choiceLine, ProgramsService } from '../programs/programs.service';
import { StorageService } from '../storage/storage.service';
import { TrainerAssignmentsService } from '../trainers/trainer-assignments.service';
import { MemberIdService } from '../trainees/member-id.service';
import { idBasis, TraineeAccountsService } from '../trainees/trainee-accounts.service';
import { User } from '../users/user.entity';
import { checkRegistrationFiles, type UploadedFile } from './registration-files';
import { assertRegistrationMove } from './registration-status';
import { Registration, RegistrationChoice, RegistrationPayment } from './registration.entity';
import {
  choiceName,
  storedFileType,
  toChoiceView,
  toRegistrationDetail,
  toRegistrationSummary,
} from './registration.views';
import { registrationsCsv } from './registrations-csv';

const WITH_CHOICES = {
  choices: { program: true, programOption: true },
  traineeProfile: true,
} as const;

const WITH_DETAIL = { ...WITH_CHOICES, payment: { recordedBy: true } } as const;

/** The inbox shows the latest registrations first; older ones come with paging later. */
const INBOX_LIMIT = 200;
/** The export holds every matching registration, up to this many. */
const EXPORT_LIMIT = 5000;

/** `%`, `_` and `\` match literally in a search. */
function likePattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

/**
 * Registrations from the public form (FR-CRD-05, FR-INT-03) and turning one
 * into a trainee or intern account with enrolments (FR-ADM-01, FR-ADM-07).
 */
@Injectable()
export class RegistrationsService {
  private readonly logger = new Logger(RegistrationsService.name);

  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Registration) private readonly registrations: Repository<Registration>,
    private readonly programs: ProgramsService,
    private readonly storage: StorageService,
    private readonly mailer: MailerService,
    private readonly accounts: TraineeAccountsService,
    private readonly memberIds: MemberIdService,
    private readonly trainers: TrainerAssignmentsService,
    private readonly audit: AuditService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /**
   * Saves a registration: checks the files and every choice against the live
   * catalogue, stores the files privately, records each choice with its mode
   * and the fee shown, then emails the applicant and the Admin team. Email
   * failures are logged; the registration is kept either way.
   */
  async submit(
    input: RegistrationInput,
    files: Partial<Record<RegistrationFileField, UploadedFile | undefined>>,
  ): Promise<void> {
    const { accepted, problems } = checkRegistrationFiles(files, input);
    if (problems.length) {
      throw new ApiException(
        HttpStatus.BAD_REQUEST,
        ErrorCode.VALIDATION_FAILED,
        'An uploaded file was refused.',
        problems,
      );
    }
    const resolved = await this.programs.resolveChoices(input);

    const id = randomUUID();
    const keys: Partial<Record<RegistrationFileField, string>> = {};
    for (const file of accepted) {
      const name = file.field === 'paymentProof' ? 'payment-proof' : 'recommendation-letter';
      const stored = await this.storage.put(
        `registrations/${id}/${name}.${file.extension}`,
        file.buffer,
        file.contentType,
      );
      keys[file.field] = stored.key;
    }

    const now = new Date();
    await this.dataSource.transaction(async (manager) => {
      await manager.getRepository(Registration).insert({
        id,
        status: RegistrationStatus.NEW,
        fullName: input.fullName,
        email: input.email.trim().toLowerCase(),
        phone: toInternationalPhone(input.phone, input.country),
        gender: input.gender,
        country: input.country,
        homeAddress: input.homeAddress,
        institution: input.institution,
        fieldOfStudy: input.fieldOfStudy,
        educationLevel: input.educationLevel,
        hasLaptop: input.hasLaptop,
        referralSource: input.referralSource ?? null,
        message: input.message?.trim() || null,
        academicInternship: input.academicInternship,
        internshipTrack: input.academicInternship ? (input.internshipTrack ?? null) : null,
        feeTermsAt: now,
        consentAt: now,
        paymentProofKey: keys.paymentProof ?? null,
        recommendationLetterKey: keys.recommendationLetter ?? null,
        traineeProfileId: null,
      });
      await manager.getRepository(RegistrationChoice).insert(
        resolved.map((choice, index) => ({
          registrationId: id,
          programId: choice.program.id,
          programOptionId: choice.option?.id ?? null,
          mode: choice.mode,
          fee: choice.program.fee,
          paymentFrequency: choice.program.paymentFrequency,
          sortOrder: index,
        })),
      );
    });

    const lines = resolved.map(choiceLine);
    await this.trySend(input.email, registrationReceivedEmail(input.fullName, lines));
    const inbox = new URL('/admin', this.config.get('WEB_ORIGIN', { infer: true })).toString();
    const admins = await this.dataSource
      .getRepository(User)
      .findBy({ role: Role.ADMIN, status: UserStatus.ACTIVE });
    for (const admin of admins) {
      if (admin.email) {
        await this.trySend(admin.email, newRegistrationEmail(input, lines, inbox));
      }
    }
  }

  /** FR-ADM-07: the inbox, newest first, filtered by status, track and a search. */
  async list(query: RegistrationListQuery): Promise<RegistrationSummary[]> {
    const registrations = await this.search(query, INBOX_LIMIT, false);
    return registrations.map(toRegistrationSummary);
  }

  /** How many registrations are in each status (whatever the filters). */
  async counts(): Promise<RegistrationCounts> {
    const rows = await this.registrations
      .createQueryBuilder('r')
      .select('r.status', 'status')
      .addSelect('COUNT(*)::int', 'count')
      .groupBy('r.status')
      .getRawMany<{ status: RegistrationStatus; count: number }>();
    const counts = Object.fromEntries(
      Object.values(RegistrationStatus).map((status) => [status, 0]),
    ) as RegistrationCounts;
    for (const row of rows) counts[row.status] = row.count;
    return counts;
  }

  async get(id: string): Promise<RegistrationDetail> {
    const registration = await this.load(this.dataSource.manager, id);
    return toRegistrationDetail(
      registration,
      await this.previewMemberId(registration),
      await this.trainerPlan(registration),
    );
  }

  /** FR-TRA-02: a suggested trainer per program, until the account is created. */
  private async trainerPlan(registration: Registration) {
    if (registration.traineeProfileId) return [];
    if (registration.status === RegistrationStatus.CANCELLED) return [];
    const choices = (registration.choices ?? []).toSorted((a, b) => a.sortOrder - b.sortOrder);
    return this.trainers.plan(
      choices.map((choice) => {
        const internship = choice.program?.kind === 'INTERNSHIP';
        return {
          programId: choice.programId,
          internship,
          levelCode: choice.programOption?.code ?? null,
          track: internship ? (registration.internshipTrack ?? 'OF') : null,
          programName: choice.program?.name ?? '',
          programCode: choice.program?.code ?? null,
          optionLabel: choice.programOption?.label ?? null,
        };
      }),
    );
  }

  /**
   * FR-ID-01: the ID the account would get if created now; null once an
   * account exists (from this registration or the same email) or when the
   * first program has no code.
   */
  private async previewMemberId(registration: Registration): Promise<string | null> {
    if (registration.traineeProfileId) return null;
    if (registration.status === RegistrationStatus.CANCELLED) return null;
    const existing = await this.dataSource
      .getRepository(User)
      .existsBy({ email: registration.email });
    if (existing) return null;
    const kind = registration.academicInternship ? MemberKind.INTERN : MemberKind.TRAINEE;
    const choices = (registration.choices ?? []).toSorted((a, b) => a.sortOrder - b.sortOrder);
    if (kind === MemberKind.TRAINEE && choices.length === 0) return null;
    return this.memberIds.preview(idBasis(kind, choices, registration.internshipTrack));
  }

  /** The matching registrations as CSV, with the payment columns. */
  async exportCsv(query: RegistrationListQuery): Promise<string> {
    const registrations = await this.search(query, EXPORT_LIMIT, true);
    return registrationsCsv(
      registrations.map((registration) => toRegistrationDetail(registration)),
    );
  }

  /** A stored upload, for an Admin to view; 404 when there is none. */
  async file(
    id: string,
    field: RegistrationFileField,
  ): Promise<{ body: Readable; contentType: string; size?: number }> {
    const registration = await this.registrations.findOneBy({ id });
    const key =
      field === 'paymentProof'
        ? registration?.paymentProofKey
        : registration?.recommendationLetterKey;
    const file = key ? await this.storage.get(key) : null;
    if (!key || !file) {
      throw new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'File not found.');
    }
    // Trust the type the API chose when storing it, not the bucket's metadata.
    return { ...file, contentType: storedFileType(key) ?? 'application/octet-stream' };
  }

  /**
   * Records the registration fee after the Admin checked the proof, and
   * moves the registration from New to Payment received.
   */
  async recordPayment(
    id: string,
    input: RecordRegistrationPaymentInput,
    adminId: string,
  ): Promise<RegistrationDetail> {
    await this.dataSource.transaction(async (manager) => {
      const registration = await this.load(manager, id, { lock: true });
      assertRegistrationMove(registration.status, RegistrationStatus.PAYMENT_RECEIVED);
      await manager.getRepository(RegistrationPayment).insert({
        registrationId: id,
        amount: input.amount,
        method: input.method,
        reference: input.reference?.trim() || null,
        paidOn: input.paidOn,
        recordedById: adminId,
      });
      await manager
        .getRepository(Registration)
        .update(id, { status: RegistrationStatus.PAYMENT_RECEIVED });
      await this.audit.record(
        {
          actorId: adminId,
          action: 'registration.record_payment',
          entity: 'registration',
          entityId: id,
          metadata: { amount: input.amount, method: input.method },
        },
        manager,
      );
    });
    return this.get(id);
  }

  /** Payment received → Confirmed: the Admin accepts the registration. */
  async confirm(id: string, adminId: string): Promise<RegistrationDetail> {
    return this.move(id, RegistrationStatus.CONFIRMED, adminId, 'registration.confirm');
  }

  /** Cancels a registration that has no account yet; the reason goes to the audit log. */
  async cancel(
    id: string,
    input: CancelRegistrationInput,
    adminId: string,
  ): Promise<RegistrationDetail> {
    return this.move(id, RegistrationStatus.CANCELLED, adminId, 'registration.cancel', {
      reason: input.reason?.trim() || null,
    });
  }

  /** Replaces the staff notes (an empty text clears them). The text is not copied to the audit log. */
  async updateNotes(id: string, notes: string, adminId: string): Promise<RegistrationDetail> {
    await this.dataSource.transaction(async (manager) => {
      await this.load(manager, id, { lock: true });
      await manager.getRepository(Registration).update(id, { internalNotes: notes.trim() || null });
      await this.audit.record(
        {
          actorId: adminId,
          action: 'registration.update_notes',
          entity: 'registration',
          entityId: id,
        },
        manager,
      );
    });
    return this.get(id);
  }

  /**
   * FR-ADM-01 from a registration: creates the trainee (or, for the
   * internship track, intern) account with a generated ID and temporary
   * password, enrols them in every choice with its mode, closes the
   * registration and audits it. If a trainee account with the applicant's
   * email already exists, the programs are added to it instead (already
   * followed programs are skipped). The login details are emailed after the
   * transaction commits.
   */
  async enrol(
    id: string,
    adminId: string,
    input: EnrolFromRegistrationInput = {},
  ): Promise<EnrolFromRegistrationResponse> {
    let password: string | null = null;
    const outcome = await this.dataSource.transaction(async (manager) => {
      const registration = await this.load(manager, id, { lock: true });
      if (registration.traineeProfileId) {
        throw new ApiException(
          HttpStatus.CONFLICT,
          ErrorCode.ALREADY_ENROLLED,
          'An account was already created from this registration.',
        );
      }
      assertRegistrationMove(registration.status, RegistrationStatus.ACCOUNT_CREATED);

      // SRD 5.1: the Admin may set or correct the internship area first.
      const track = registration.academicInternship
        ? (input.internshipTrack ?? registration.internshipTrack ?? null)
        : null;
      if (registration.academicInternship && !track) {
        throw new ApiException(
          HttpStatus.BAD_REQUEST,
          ErrorCode.VALIDATION_FAILED,
          'Choose the internship area before creating the account.',
        );
      }
      if (track !== registration.internshipTrack) {
        await manager
          .getRepository(Registration)
          .update(registration.id, { internshipTrack: track });
      }
      let profile = await this.accounts.findByEmail(manager, registration.email);
      const created = profile === null;
      const choices = (registration.choices ?? []).toSorted((a, b) => a.sortOrder - b.sortOrder);
      const kind = registration.academicInternship ? MemberKind.INTERN : MemberKind.TRAINEE;
      if (!profile) {
        password = generatePassword();
        const first = choices[0];
        profile = await this.accounts.create(
          manager,
          {
            fullName: registration.fullName,
            email: registration.email,
            phone: registration.phone,
            kind,
            idBasis: idBasis(kind, choices, track),
            program: first ? choiceName(toChoiceView(first)) : null,
          },
          await hashPassword(password),
        );
      }
      const added = await this.accounts.enrol(
        manager,
        profile.id,
        choices.map((choice) => ({
          programId: choice.programId,
          programOptionId: choice.programOptionId,
          mode: choice.mode,
        })),
        registration.id,
        track,
        {
          actorId: adminId,
          picks: input.trainers
            ? new Map(input.trainers.map((pick) => [pick.programId, pick.trainerId]))
            : undefined,
        },
      );

      await manager.getRepository(Registration).update(registration.id, {
        traineeProfileId: profile.id,
        status: RegistrationStatus.ACCOUNT_CREATED,
      });
      await this.audit.record(
        {
          actorId: adminId,
          action: created ? 'registration.create_account' : 'registration.add_programs',
          entity: 'registration',
          entityId: registration.id,
          metadata: { memberId: profile.memberId, enrolments: added },
        },
        manager,
      );
      return { registration, profile, created, added };
    });

    const { registration, profile, created, added } = outcome;
    const lines = (registration.choices ?? [])
      .toSorted((a, b) => a.sortOrder - b.sortOrder)
      .map((choice) => {
        const view = toChoiceView(choice);
        return { ...view, name: choiceName(view) };
      });
    const loginUrl = new URL('/login', this.config.get('WEB_ORIGIN', { infer: true })).toString();
    await this.trySend(
      registration.email,
      created && password
        ? traineeAccountEmail(
            {
              fullName: profile.fullName,
              memberId: profile.memberId,
              kind: profile.kind,
              password,
            },
            lines,
            loginUrl,
          )
        : programsAddedEmail(profile.fullName, lines, loginUrl),
    );
    return { memberId: profile.memberId, created, enrolments: added };
  }

  private async move(
    id: string,
    to: RegistrationStatus,
    adminId: string,
    action: string,
    metadata?: Record<string, unknown>,
  ): Promise<RegistrationDetail> {
    await this.dataSource.transaction(async (manager) => {
      const registration = await this.load(manager, id, { lock: true });
      assertRegistrationMove(registration.status, to);
      await manager.getRepository(Registration).update(id, { status: to });
      await this.audit.record(
        { actorId: adminId, action, entity: 'registration', entityId: id, metadata },
        manager,
      );
    });
    return this.get(id);
  }

  private search(query: RegistrationListQuery, limit: number, withPayment: boolean) {
    const builder = this.registrations
      .createQueryBuilder('r')
      .leftJoinAndSelect('r.choices', 'choice')
      .leftJoinAndSelect('choice.program', 'program')
      .leftJoinAndSelect('choice.programOption', 'option')
      .leftJoinAndSelect('r.traineeProfile', 'profile')
      .orderBy('r.createdAt', 'DESC')
      .addOrderBy('choice.sortOrder', 'ASC')
      .take(limit);
    if (withPayment) {
      builder
        .leftJoinAndSelect('r.payment', 'payment')
        .leftJoinAndSelect('payment.recordedBy', 'recorder');
    }
    if (query.status) builder.andWhere('r.status = :status', { status: query.status });
    if (query.track) {
      builder.andWhere('r.academicInternship = :intern', {
        intern: query.track === MemberKind.INTERN,
      });
    }
    if (query.q) {
      // Phones are stored as +250788412900, so "0788 412 900" matches on its
      // digits without the leading 0.
      const digits = query.q.replace(/\D/g, '').replace(/^0+/, '');
      builder.andWhere(
        `(r.fullName ILIKE :q OR r.email ILIKE :q OR r.phone ILIKE :q OR (
          length(:digits) >= 6 AND regexp_replace(r.phone, '\\D', '', 'g') LIKE '%' || :digits || '%'
        ) OR EXISTS (
          SELECT 1 FROM registration_choices c
          JOIN programs p ON p.id = c.program_id
          LEFT JOIN program_options o ON o.id = c.program_option_id
          WHERE c.registration_id = r.id AND (p.name ILIKE :q OR o.label ILIKE :q)
        ))`,
        { q: likePattern(query.q), digits },
      );
    }
    return builder.getMany();
  }

  private async load(
    manager: EntityManager,
    id: string,
    { lock = false } = {},
  ): Promise<Registration> {
    const repo = manager.getRepository(Registration);
    // Lock the row first (Postgres cannot lock the outer-joined relations), then load it whole.
    if (lock) await repo.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
    const registration = await repo.findOne({ where: { id }, relations: WITH_DETAIL });
    if (!registration) {
      throw new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'Registration not found.');
    }
    return registration;
  }

  /** The trainee profile of an existing account with this email; another role's account is a conflict. */
  private async trySend(to: string, message: Parameters<MailerService['send']>[1]) {
    try {
      await this.mailer.send(to, message);
    } catch {
      this.logger.warn(`Email "${message.subject}" was not sent; the data is saved.`);
    }
  }
}
