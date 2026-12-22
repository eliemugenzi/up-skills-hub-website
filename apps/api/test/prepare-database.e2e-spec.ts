import { Role } from '@up-skills-hub/shared';
import { prepareDatabase, type PrepareDatabaseOptions } from '../src/database/prepare-database';
import { Program } from '../src/modules/programs/program.entity';
import { User } from '../src/modules/users/user.entity';
import { createUser, resetDatabase, type TestApp, createTestApp } from './test-app';

describe('prepareDatabase (runs when the API starts in production)', () => {
  let t: TestApp;
  let logs: string[];

  const options = (overrides: Partial<PrepareDatabaseOptions> = {}): PrepareDatabaseOptions => ({
    bootstrapAdminEmail: '',
    adminLoginUrl: 'https://upskillshub.rw/admin/login',
    send: (to, message) => t.mailer.send(to, message),
    log: (message) => logs.push(message),
    ...overrides,
  });

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(() => t.app.close());
  beforeEach(async () => {
    logs = [];
    await resetDatabase(t.db);
    await t.db.query('TRUNCATE "programs" CASCADE');
  });

  it('adds the program catalogue once, published, and leaves it alone afterwards', async () => {
    await prepareDatabase(t.db, options());
    const count = await t.db.getRepository(Program).countBy({ isPublished: true });
    expect(count).toBe(42);
    expect(logs).toContain('Migrations: database already up to date.');
    expect(logs).toContain('Programs: 42 added, 0 already there.');

    await t.db.getRepository(Program).update({ slug: 'frontend-development' }, { fee: 1 });
    await prepareDatabase(t.db, options());
    expect(logs).toContain('Programs: 0 added, 42 already there.');
    const edited = await t.db
      .getRepository(Program)
      .findOneByOrFail({ slug: 'frontend-development' });
    expect(edited.fee).toBe(1);
  });

  it('creates the bootstrap admin once and emails the temporary password', async () => {
    await prepareDatabase(t.db, options({ bootstrapAdminEmail: 'director@upskillshub.rw' }));
    await prepareDatabase(t.db, options({ bootstrapAdminEmail: 'director@upskillshub.rw' }));

    const admins = await t.db.getRepository(User).findBy({ email: 'director@upskillshub.rw' });
    expect(admins).toHaveLength(1);
    expect(admins[0]).toMatchObject({ role: Role.ADMIN, mustChangePassword: true });
    expect(t.mailer.lastTo('director@upskillshub.rw')?.text).toContain(
      'https://upskillshub.rw/admin/login',
    );
    expect(logs).toContain('Admin: director@upskillshub.rw already exists; nothing changed.');
  });

  it('keeps going, saving no admin, when the email cannot be sent', async () => {
    const failingSend = () =>
      Promise.reject(new Error('the upskillshub.rw domain is not verified'));

    await expect(
      prepareDatabase(
        t.db,
        options({ bootstrapAdminEmail: 'director@upskillshub.rw', send: failingSend }),
      ),
    ).resolves.toBeUndefined();

    expect(await t.db.getRepository(User).countBy({ email: 'director@upskillshub.rw' })).toBe(0);
    expect(logs).toContain('Admin: NOT created, because the upskillshub.rw domain is not verified');
    expect(await t.db.getRepository(Program).count()).toBe(42);
  });

  it('refuses to turn an employer account into the admin', async () => {
    await createUser(t.db, Role.EMPLOYER, 'boss@example.com');

    await prepareDatabase(t.db, options({ bootstrapAdminEmail: 'boss@example.com' }));

    const user = await t.db.getRepository(User).findOneByOrFail({ email: 'boss@example.com' });
    expect(user.role).toBe(Role.EMPLOYER);
    expect(logs.some((line) => line.startsWith('Admin: NOT created. boss@example.com'))).toBe(true);
  });
});
