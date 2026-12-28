import { Readable } from 'node:stream';
import { Controller, Get, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  EmployerType,
  MemberKind,
  Role,
  type UserStatus,
  UserStatus as Status,
} from '@up-skills-hub/shared';
import request from 'supertest';
import { type App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { Roles } from '../src/common/decorators/auth.decorators';
import { configureApp } from '../src/app.setup';
import { loadCatalogue } from '../src/database/seed-data/catalogue';
import { INITIAL_PARTNERS } from '../src/database/seed-data/partners';
import { INITIAL_INTERNSHIP, INITIAL_SITE_SECTIONS } from '../src/database/seed-data/site-content';
import { INITIAL_SERVICES } from '../src/database/seed-data/services';
import { hashPassword } from '../src/modules/auth/crypto';
import { EmployerProfile } from '../src/modules/employers/employer-profile.entity';
import { MailerService } from '../src/modules/mailer/mailer.service';
import { type EmailMessage } from '../src/modules/mailer/templates';
import { importCatalogue } from '../src/modules/programs/catalogue-import';
import { StorageService } from '../src/modules/storage/storage.service';
import { TraineeProfile } from '../src/modules/trainees/trainee-profile.entity';
import { User } from '../src/modules/users/user.entity';

/** Records emails instead of sending them, so tests can read codes and links. */
export class FakeMailer {
  readonly sent: { to: string; message: EmailMessage }[] = [];

  send(to: string, message: EmailMessage): Promise<void> {
    this.sent.push({ to, message });
    return Promise.resolve();
  }

  lastTo(to: string): EmailMessage | undefined {
    return [...this.sent].reverse().find((mail) => mail.to === to)?.message;
  }
}

/** Keeps stored files in memory instead of the bucket. */
export class FakeStorage {
  readonly files = new Map<string, { body: Buffer; contentType: string }>();

  put(key: string, body: Buffer, contentType: string): Promise<{ key: string }> {
    this.files.set(key, { body, contentType });
    return Promise.resolve({ key });
  }

  delete(key: string): Promise<void> {
    this.files.delete(key);
    return Promise.resolve();
  }

  get(key: string) {
    const file = this.files.get(key);
    if (!file) return Promise.resolve(null);
    return Promise.resolve({
      body: Readable.from([file.body]),
      contentType: file.contentType,
      size: file.body.length,
    });
  }
}

/** Test-only endpoints to check the global guards (FR-AUTH-03, FR-AUTH-08). */
@Controller('probe')
class ProbeController {
  @Get('any')
  any() {
    return { ok: true };
  }

  @Roles(Role.ADMIN)
  @Get('admin')
  admin() {
    return { ok: true };
  }
}

export interface TestApp {
  app: INestApplication<App>;
  db: DataSource;
  mailer: FakeMailer;
  storage: FakeStorage;
}

/** Boots the real app on the test database, migrated and empty. */
export async function createTestApp(): Promise<TestApp> {
  const mailer = new FakeMailer();
  const storage = new FakeStorage();
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
    controllers: [ProbeController],
  })
    .overrideProvider(MailerService)
    .useValue(mailer)
    .overrideProvider(StorageService)
    .useValue(storage)
    .compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>({ rawBody: true });
  configureApp(app);
  await app.init();
  const db = app.get(DataSource);
  await db.runMigrations();
  return { app, db, mailer, storage };
}

const TABLES = [
  'certificate_events',
  'certificates',
  'disputes',
  'ratings',
  'direct_payments',
  'messages',
  'message_threads',
  'task_invites',
  'applications',
  'payment_events',
  'payments',
  'task_skills',
  'tasks',
  'portfolio_project_skills',
  'portfolio_projects',
  'trainee_skills',
  'stories',
  'success_projects',
  'team_members',
  'site_sections',
  'services',
  'partners',
  'inbox_notes',
  'inbox_messages',
  'internship_deliverables',
  'internships',
  'enrolment_fee_payments',
  'program_announcements',
  'enrolments',
  'registration_payments',
  'registration_choices',
  'registrations',
  'audit_logs',
  'login_attempts',
  'sessions',
  'password_reset_tokens',
  'admin_login_challenges',
  'trainee_profiles',
  'employer_profiles',
  'users',
];

/** Empties every table except the program catalogue (see seedPrograms). */
export async function resetDatabase(db: DataSource): Promise<void> {
  await db.query(`TRUNCATE ${TABLES.map((t) => `"${t}"`).join(', ')} CASCADE`);
  await db.query(
    `UPDATE marketplace_settings SET fee_percent = 1, minimum_fee_rwf = 500, minimum_budget_rwf = 10000, training_fee_due_day = 5,
       maintenance_enabled = false, maintenance_until = NULL, maintenance_notes = '{}'`,
  );
}

/**
 * Restores the six services and the partners the ServicesAndPartners
 * migration starts with, and the site sections from the SiteContent one.
 */
export async function seedSiteContent(db: DataSource): Promise<void> {
  for (const service of INITIAL_SERVICES) {
    await db.query(
      `INSERT INTO services (slug, name, icon, summary, description, benefits, image_url, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        service.slug,
        service.name,
        service.icon,
        service.summary,
        service.description,
        JSON.stringify(service.benefits),
        service.imageUrl,
        service.sortOrder,
      ],
    );
  }
  for (const [index, partner] of INITIAL_PARTNERS.entries()) {
    await db.query(
      `INSERT INTO partners (name, logo_url, website_url, sort_order) VALUES ($1, $2, $3, $4)`,
      [partner.name, partner.logoUrl, partner.websiteUrl, index + 1],
    );
  }
  for (const [key, value] of Object.entries(INITIAL_SITE_SECTIONS)) {
    await db.query(`INSERT INTO site_sections (key, value) VALUES ($1, $2)`, [
      key,
      JSON.stringify(value),
    ]);
  }
  // AD12: the CEO message starts empty and hidden (SuccessStories migration).
  await db.query(`INSERT INTO site_sections (key, value) VALUES ('LEADERSHIP', $1)`, [
    JSON.stringify({ name: '', role: '', quote: '', photoUrl: null, visible: false }),
  ]);
  // AD5: the Internship page's texts (ProgramAdmin migration).
  await db.query(`INSERT INTO site_sections (key, value) VALUES ('INTERNSHIP', $1)`, [
    JSON.stringify(INITIAL_INTERNSHIP),
  ]);
}

/**
 * Loads (or restores) the real program catalogue, as the development seed
 * does. Programs are not truncated between tests, so this also removes
 * programs a test added (AD5) and puts back order, publishing and options.
 * Call it after resetDatabase, which removes what points at programs.
 */
export async function seedPrograms(db: DataSource): Promise<void> {
  const catalogue = loadCatalogue();
  await db.query(`DELETE FROM programs WHERE NOT (slug = ANY($1))`, [
    catalogue.map((program) => program.slug),
  ]);
  await db.transaction((manager) => importCatalogue(manager, catalogue, { updateExisting: true }));
  await db.query(
    `UPDATE programs SET is_published = true, slug_locked_at = now(), sort_order = number,
       outline_pdf_url = NULL, outline_name = NULL, outline_size = NULL, outline_uploaded_at = NULL`,
  );
  await db.query(`UPDATE program_options SET visible = true`);
}

/** Logs in an admin through both steps (password, then the emailed code); returns the cookies. */
export async function loginAsAdmin(
  server: App,
  mailer: FakeMailer,
  email = 'admin@example.com',
): Promise<string> {
  const step1 = await request(server)
    .post('/api/auth/login/admin')
    .send({ email, password: PASSWORD })
    .expect(200);
  const code = /\b(\d{6})\b/.exec(mailer.lastTo(email)?.subject ?? '')?.[1];
  const step2 = await request(server)
    .post('/api/auth/login/admin/verify')
    .send({ challengeId: step1.body.challenge.challengeId, code })
    .expect(200);
  return cookiesFrom(step2.headers['set-cookie']);
}

export const PASSWORD = 'Kigali2026';
let cachedHash: Promise<string> | null = null;
const passwordHash = () => (cachedHash ??= hashPassword(PASSWORD));

export async function createTrainee(
  db: DataSource,
  options: {
    memberId?: string;
    mustChangePassword?: boolean;
    status?: UserStatus;
    email?: string | null;
  } = {},
): Promise<User> {
  const memberId = options.memberId ?? 'USH-2026-0001';
  const user = await db.getRepository(User).save(
    db.getRepository(User).create({
      role: Role.TRAINEE,
      email: options.email === undefined ? 'trainee@example.com' : options.email,
      phone: null,
      passwordHash: await passwordHash(),
      status: options.status ?? Status.ACTIVE,
      mustChangePassword: options.mustChangePassword ?? false,
    }),
  );
  await db.getRepository(TraineeProfile).insert({
    userId: user.id,
    memberId,
    kind: memberId.includes('-INT-') ? MemberKind.INTERN : MemberKind.TRAINEE,
    fullName: 'Test Trainee',
    program: 'Frontend Development',
  });
  return user;
}

export async function createUser(
  db: DataSource,
  role: typeof Role.EMPLOYER | typeof Role.ADMIN | typeof Role.TRAINER,
  email: string,
  status: UserStatus = Status.ACTIVE,
): Promise<User> {
  const user = await db.getRepository(User).save(
    db.getRepository(User).create({
      role,
      email,
      phone: null,
      passwordHash: await passwordHash(),
      status,
      mustChangePassword: false,
    }),
  );
  if (role === Role.EMPLOYER) {
    await db.getRepository(EmployerProfile).insert({
      userId: user.id,
      type: EmployerType.COMPANY,
      name: 'Test Employer Ltd',
      contactPerson: 'Test Contact',
      tin: null,
      website: null,
      description: 'Test employer',
      approvedBy: null,
      approvedAt: null,
    });
  }
  return user;
}

/** Cookie header value ("a=1; b=2") from a response's Set-Cookie headers. */
export function cookiesFrom(setCookie: string[] | string | undefined): string {
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  return list
    .map((cookie) => cookie.split(';')[0] ?? '')
    .filter((pair) => !pair.endsWith('='))
    .join('; ');
}
