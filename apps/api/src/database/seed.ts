import { EmployerType, MemberKind, memberKindOf, Role, UserStatus } from '@up-skills-hub/shared';
import { type EntityManager } from 'typeorm';
import { hashPassword } from '../modules/auth/crypto';
import { importCatalogue } from '../modules/programs/catalogue-import';
import { EmployerProfile } from '../modules/employers/employer-profile.entity';
import { TraineeProfile } from '../modules/trainees/trainee-profile.entity';
import { User } from '../modules/users/user.entity';
import dataSource from './data-source';
import { loadCatalogue } from './seed-data/catalogue';

/**
 * Development seed data. Run with `pnpm --filter api db:seed` after
 * `db:migrate`. Seeds are idempotent: an account that already exists is left
 * alone (so a password you changed stays changed), and the program catalogue
 * is refreshed from seed-data/programs.json. Never runs in production (load
 * programs there with `db:seed:programs`).
 *
 * Every seeded account uses SEED_PASSWORD (default Kigali2026).
 */
const PASSWORD = process.env.SEED_PASSWORD ?? 'Kigali2026';
const ADMIN_EMAIL = (process.env.SEED_ADMIN_EMAIL ?? 'admin@upskillshub.rw').toLowerCase();

interface SeedMember {
  /** SRD 5.1 ID. */
  memberId: string;
  /** FR-ID-05: the pre-5.1 ID, kept as a login alias (the tests still sign in with it). */
  legacyMemberId: string;
  fullName: string;
  email: string;
  program: string;
  /** True shows the first-login screen (FR-AUTH-03). */
  mustChangePassword: boolean;
}

const members: SeedMember[] = [
  {
    memberId: 'USH-2026-TRA-FD-0001',
    legacyMemberId: 'USH-2026-0001',
    fullName: 'Aline Uwase',
    email: 'aline.trainee@example.com',
    program: 'Frontend Development',
    mustChangePassword: true,
  },
  {
    memberId: 'USH-2026-TRA-BD-0001',
    legacyMemberId: 'USH-2026-0002',
    fullName: 'Eric Mugisha',
    email: 'eric.trainee@example.com',
    program: 'Backend Development',
    mustChangePassword: false,
  },
  {
    memberId: 'USH-2026-INT-ICT-0001',
    legacyMemberId: 'USH-INT-2026-0001',
    fullName: 'Grace Ingabire',
    email: 'grace.intern@example.com',
    program: 'Academic Internship · University',
    mustChangePassword: true,
  },
];

interface SeedEmployer {
  email: string;
  name: string;
  contactPerson: string;
  status: UserStatus;
}

const employers: SeedEmployer[] = [
  {
    email: 'hiring@kigalitech.example.com',
    name: 'Kigali Tech Ltd',
    contactPerson: 'Diane Mukamana',
    status: UserStatus.ACTIVE,
  },
  {
    email: 'info@imena.example.com',
    name: 'Imena Digital Ltd',
    contactPerson: 'Jean Paul Nzabonimpa',
    status: UserStatus.PENDING,
  },
];

async function seedAdmin(manager: EntityManager, passwordHash: string): Promise<void> {
  const users = manager.getRepository(User);
  if (await users.existsBy({ email: ADMIN_EMAIL })) return;
  await users.save(
    users.create({
      role: Role.ADMIN,
      email: ADMIN_EMAIL,
      phone: null,
      passwordHash,
      status: UserStatus.ACTIVE,
      mustChangePassword: false,
    }),
  );
  console.warn(`  admin     ${ADMIN_EMAIL}`);
}

async function seedMember(manager: EntityManager, member: SeedMember, passwordHash: string) {
  const profiles = manager.getRepository(TraineeProfile);
  const exists = await profiles.exists({
    where: [
      { memberId: member.memberId },
      { memberId: member.legacyMemberId },
      { legacyMemberId: member.legacyMemberId },
    ],
  });
  if (exists) return;
  const user = await manager.getRepository(User).save(
    manager.getRepository(User).create({
      role: Role.TRAINEE,
      email: member.email,
      phone: null,
      passwordHash,
      status: UserStatus.ACTIVE,
      mustChangePassword: member.mustChangePassword,
    }),
  );
  await manager.getRepository(TraineeProfile).insert({
    userId: user.id,
    memberId: member.memberId,
    legacyMemberId: member.legacyMemberId,
    kind:
      memberKindOf(member.memberId) === MemberKind.INTERN ? MemberKind.INTERN : MemberKind.TRAINEE,
    fullName: member.fullName,
    program: member.program,
  });
  console.warn(`  ${memberKindOf(member.memberId).padEnd(9)} ${member.memberId}`);
}

async function seedEmployer(manager: EntityManager, employer: SeedEmployer, passwordHash: string) {
  if (await manager.getRepository(User).existsBy({ email: employer.email })) return;
  const active = employer.status === UserStatus.ACTIVE;
  const user = await manager.getRepository(User).save(
    manager.getRepository(User).create({
      role: Role.EMPLOYER,
      email: employer.email,
      phone: '0788000000',
      // Pending employers get their password only when the Admin approves them.
      passwordHash: active ? passwordHash : null,
      status: employer.status,
      mustChangePassword: false,
    }),
  );
  await manager.getRepository(EmployerProfile).insert({
    userId: user.id,
    type: EmployerType.COMPANY,
    name: employer.name,
    contactPerson: employer.contactPerson,
    tin: null,
    website: null,
    description: 'Seeded employer for local development.',
    approvedBy: null,
    approvedAt: active ? new Date() : null,
  });
  console.warn(`  employer  ${employer.email} (${employer.status})`);
}

async function seed(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('The development seed must not run in production.');
  }
  await dataSource.initialize();
  try {
    const passwordHash = await hashPassword(PASSWORD);
    console.warn('Seeding programs and accounts (existing accounts are skipped):');
    await dataSource.transaction(async (manager) => {
      const programs = await importCatalogue(manager, loadCatalogue(), { updateExisting: true });
      console.warn(
        `  programs  ${programs.created.length} created, ${programs.updated.length} updated`,
      );
      await seedAdmin(manager, passwordHash);
      for (const member of members) await seedMember(manager, member, passwordHash);
      for (const employer of employers) await seedEmployer(manager, employer, passwordHash);
    });
    console.warn(`Done. Seeded accounts use the password from SEED_PASSWORD.`);
  } finally {
    await dataSource.destroy();
  }
}

seed().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
