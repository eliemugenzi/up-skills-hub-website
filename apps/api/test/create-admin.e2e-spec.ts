import { Role } from '@up-skills-hub/shared';
import request from 'supertest';
import { type App } from 'supertest/types';
import { AuditLog } from '../src/modules/audit/audit-log.entity';
import { createAdmin } from '../src/modules/users/create-admin';
import { User } from '../src/modules/users/user.entity';
import { createUser, resetDatabase, type TestApp, createTestApp } from './test-app';

const LOGIN_URL = 'http://localhost:3000/admin/login';

describe('db:create-admin (first admin on a new deployment)', () => {
  let t: TestApp;
  let server: App;
  const send = (to: string, message: Parameters<TestApp['mailer']['send']>[1]) =>
    t.mailer.send(to, message);

  beforeAll(async () => {
    t = await createTestApp();
    server = t.app.getHttpServer() as App;
  });
  afterAll(() => t.app.close());
  beforeEach(() => resetDatabase(t.db));

  it('creates an admin, emails a temporary password and audits it', async () => {
    const result = await createAdmin(t.db, send, {
      email: ' Director@UpSkillsHub.rw ',
      loginUrl: LOGIN_URL,
    });
    expect(result.status).toBe('CREATED');

    const user = await t.db
      .getRepository(User)
      .findOneByOrFail({ email: 'director@upskillshub.rw' });
    expect(user).toMatchObject({ role: Role.ADMIN, mustChangePassword: true });
    const audit = await t.db.getRepository(AuditLog).findOneByOrFail({ entityId: user.id });
    expect(audit).toMatchObject({ action: 'admin.create', actorId: null });

    const mail = t.mailer.lastTo('director@upskillshub.rw');
    expect(mail?.text).toContain(LOGIN_URL);
    const password = /Temporary password: (\S+)/.exec(mail?.text ?? '')?.[1];
    expect(password).toHaveLength(12);

    // The emailed password works at the staff login, which then sends the 6-digit code.
    await request(server)
      .post('/api/auth/login/admin')
      .send({ email: 'director@upskillshub.rw', password })
      .expect(200);
  });

  it('leaves an existing admin alone', async () => {
    await createUser(t.db, Role.ADMIN, 'director@upskillshub.rw');
    const sentBefore = t.mailer.sent.length;
    const result = await createAdmin(t.db, send, {
      email: 'director@upskillshub.rw',
      loginUrl: LOGIN_URL,
    });
    expect(result.status).toBe('EXISTS');
    expect(t.mailer.sent).toHaveLength(sentBefore);
  });

  it('refuses an email that belongs to an employer', async () => {
    await createUser(t.db, Role.EMPLOYER, 'hr@company.example.com');
    const result = await createAdmin(t.db, send, {
      email: 'hr@company.example.com',
      loginUrl: LOGIN_URL,
    });
    expect(result).toEqual({ status: 'EMAIL_TAKEN', role: Role.EMPLOYER });
  });

  it('saves nothing when the email cannot be sent, so it can be run again', async () => {
    const failing = () => Promise.reject(new Error('SMTP down'));
    await expect(
      createAdmin(t.db, failing, { email: 'director@upskillshub.rw', loginUrl: LOGIN_URL }),
    ).rejects.toThrow('SMTP down');
    expect(await t.db.getRepository(User).countBy({ email: 'director@upskillshub.rw' })).toBe(0);
    expect(await t.db.getRepository(AuditLog).count()).toBe(0);
  });
});
