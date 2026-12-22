import { randomUUID } from 'node:crypto';
import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import {
  type EnrolFromRegistrationResponse,
  ErrorCode,
  MemberKind,
  type RegistrationDetail,
  type RegistrationFileField,
  type RegistrationInput,
  type RegistrationListQuery,
  RegistrationStatus,
  type RegistrationSummary,
  Role,
  UserStatus,
} from '@up-skills-hub/shared';
import { DataSource, type EntityManager, Repository } from 'typeorm';
import { ApiException } from '../../common/exceptions/api.exception';
import { type Env } from '../../config/env';
import { AuditService } from '../audit/audit.service';
import { generatePassword, hashPassword } from '../auth/crypto';
import { MailerService } from '../mailer/mailer.service';
import {
  type ChoiceLine,
  newRegistrationEmail,
  programsAddedEmail,
  registrationReceivedEmail,
  traineeAccountEmail,
} from '../mailer/templates';
import { ProgramsService, type ResolvedChoice } from '../programs/programs.service';
import { StorageService } from '../storage/storage.service';
import { Enrolment } from '../trainees/enrolment.entity';
import { MemberIdService } from '../trainees/member-id.service';
import { TraineeProfile } from '../trainees/trainee-profile.entity';
import { User } from '../users/user.entity';
import { checkRegistrationFiles, type UploadedFile } from './registration-files';
import { Registration, RegistrationChoice } from './registration.entity';
import {
  choiceName,
  toChoiceView,
  toRegistrationDetail,
  toRegistrationSummary,
} from './registration.views';

const WITH_CHOICES = {
  choices: { program: true, programOption: true },
  traineeProfile: true,
} as const;

/** The inbox shows the latest registrations first; older ones come with paging later. */
const INBOX_LIMIT = 200;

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
    private readonly memberIds: MemberIdService,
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
        phone: input.phone,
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

    const lines = resolved.map(lineFromResolved);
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

  async list(query: RegistrationListQuery): Promise<RegistrationSummary[]> {
    const registrations = await this.registrations.find({
      where: query.status ? { status: query.status } : {},
      relations: WITH_CHOICES,
      order: { createdAt: 'DESC' },
      take: INBOX_LIMIT,
    });
    return registrations.map(toRegistrationSummary);
  }

  async get(id: string): Promise<RegistrationDetail> {
    return toRegistrationDetail(await this.load(this.dataSource.manager, id));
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
  async enrol(id: string, adminId: string): Promise<EnrolFromRegistrationResponse> {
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

      let profile = await this.existingTrainee(manager, registration.email);
      const created = profile === null;
      if (!profile) {
        password = generatePassword();
        profile = await this.createTrainee(manager, registration, await hashPassword(password));
      }

      const enrolments = manager.getRepository(Enrolment);
      let added = 0;
      for (const choice of registration.choices ?? []) {
        const already = await enrolments.existsBy({
          traineeProfileId: profile.id,
          programId: choice.programId,
          ...(choice.programOptionId ? { programOptionId: choice.programOptionId } : {}),
        });
        if (already) continue;
        await enrolments.insert({
          traineeProfileId: profile.id,
          programId: choice.programId,
          programOptionId: choice.programOptionId,
          mode: choice.mode,
          registrationId: registration.id,
        });
        added += 1;
      }

      await manager.getRepository(Registration).update(registration.id, {
        traineeProfileId: profile.id,
        status: RegistrationStatus.CLOSED,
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

  private async load(
    manager: EntityManager,
    id: string,
    { lock = false } = {},
  ): Promise<Registration> {
    const repo = manager.getRepository(Registration);
    // Lock the row first (Postgres cannot lock the outer-joined relations), then load it whole.
    if (lock) await repo.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
    const registration = await repo.findOne({ where: { id }, relations: WITH_CHOICES });
    if (!registration) {
      throw new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'Registration not found.');
    }
    return registration;
  }

  /** The trainee profile of an existing account with this email; another role's account is a conflict. */
  private async existingTrainee(
    manager: EntityManager,
    email: string,
  ): Promise<TraineeProfile | null> {
    const user = await manager
      .getRepository(User)
      .findOne({ where: { email }, relations: { traineeProfile: true } });
    if (!user) return null;
    if (user.role !== Role.TRAINEE || !user.traineeProfile) {
      throw new ApiException(
        HttpStatus.CONFLICT,
        ErrorCode.EMAIL_TAKEN,
        'This email belongs to an employer or staff account.',
      );
    }
    return user.traineeProfile;
  }

  private async createTrainee(
    manager: EntityManager,
    registration: Registration,
    passwordHash: string,
  ): Promise<TraineeProfile> {
    const kind = registration.academicInternship ? MemberKind.INTERN : MemberKind.TRAINEE;
    const user = await manager.getRepository(User).save(
      manager.getRepository(User).create({
        role: Role.TRAINEE,
        email: registration.email,
        phone: registration.phone,
        passwordHash,
        status: UserStatus.ACTIVE,
        mustChangePassword: true,
      }),
    );
    const first = (registration.choices ?? []).toSorted((a, b) => a.sortOrder - b.sortOrder)[0];
    const profiles = manager.getRepository(TraineeProfile);
    return profiles.save(
      profiles.create({
        userId: user.id,
        memberId: await this.memberIds.next(kind, new Date(), manager),
        kind,
        fullName: registration.fullName,
        program: first ? choiceName(toChoiceView(first)).slice(0, 120) : null,
      }),
    );
  }

  private async trySend(to: string, message: Parameters<MailerService['send']>[1]) {
    try {
      await this.mailer.send(to, message);
    } catch {
      this.logger.warn(`Email "${message.subject}" was not sent; the data is saved.`);
    }
  }
}

function lineFromResolved(choice: ResolvedChoice): ChoiceLine {
  return {
    name: choice.option?.label ?? choice.program.name,
    mode: choice.mode,
    fee: choice.program.fee,
    paymentFrequency: choice.program.paymentFrequency,
  };
}
