import { Role, UserStatus } from '@up-skills-hub/shared';
import request from 'supertest';
import { type App } from 'supertest/types';
import {
  cookiesFrom,
  createTestApp,
  createTrainee,
  createUser,
  loginAsAdmin,
  PASSWORD,
  resetDatabase,
  type TestApp,
} from './test-app';

/** The temporary password in an invitation or new-password email. */
function passwordIn(text: string | undefined): string {
  const match = /Temporary password:?\s*(\S+)/.exec(text ?? '');
  if (!match?.[1]) throw new Error(`No password in: ${text}`);
  return match[1];
}

describe('AD11 admin users, account and security (e2e, FR-ADM-10)', () => {
  let ctx: TestApp;
  let server: App;
  let me: string;

  const as = (cookies: string) => ({
    get: (url: string) => request(server).get(url).set('Cookie', cookies),
    post: (url: string, body: object = {}) =>
      request(server).post(url).set('Cookie', cookies).send(body),
    patch: (url: string, body: object = {}) =>
      request(server).patch(url).set('Cookie', cookies).send(body),
  });
  const idOf = async (email: string) =>
    (await ctx.db.query(`SELECT id FROM users WHERE email = $1`, [email]))[0].id as string;
  const audits = async (action: string) =>
    (await ctx.db.query(`SELECT count(*)::int AS n FROM audit_logs WHERE action = $1`, [action]))[0]
      .n as number;

  beforeAll(async () => {
    ctx = await createTestApp();
    server = ctx.app.getHttpServer();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  beforeEach(async () => {
    await resetDatabase(ctx.db);
    ctx.mailer.sent.length = 0;
    await createUser(ctx.db, Role.ADMIN, 'admin@example.com');
    me = await loginAsAdmin(server, ctx.mailer);
  });

  describe('access', () => {
    const endpoints: [string, string][] = [
      ['get', '/api/admin/users'],
      ['post', '/api/admin/users'],
      ['post', '/api/admin/users/00000000-0000-4000-8000-000000000000/resend-login'],
      ['post', '/api/admin/users/00000000-0000-4000-8000-000000000000/deactivate'],
      ['post', '/api/admin/users/00000000-0000-4000-8000-000000000000/reactivate'],
      ['patch', '/api/admin/account'],
      ['get', '/api/admin/settings/security'],
    ];

    it.each(endpoints)('%s %s needs a signed-in admin', async (method, url) => {
      await (request(server) as unknown as Record<string, (u: string) => request.Test>)[method]!(
        url,
      ).expect(401);
      await createUser(ctx.db, Role.EMPLOYER, 'hr@example.com');
      const login = await request(server)
        .post('/api/auth/login/employer')
        .send({ email: 'hr@example.com', password: PASSWORD })
        .expect(200);
      const employer = cookiesFrom(login.headers['set-cookie']);
      await (request(server) as unknown as Record<string, (u: string) => request.Test>)[method]!(
        url,
      )
        .set('Cookie', employer)
        .send({})
        .expect(403);
    });
  });

  it('lists staff with their status, and marks you', async () => {
    await createUser(ctx.db, Role.ADMIN, 'off@example.com', UserStatus.DEACTIVATED);
    await createUser(ctx.db, Role.ADMIN, 'new@example.com');
    await createUser(ctx.db, Role.EMPLOYER, 'hr@example.com');
    const res = await as(me).get('/api/admin/users').expect(200);
    expect(
      res.body.users.map((user: { email: string; status: string; isYou: boolean }) => [
        user.email,
        user.status,
        user.isYou,
      ]),
    ).toEqual([
      ['admin@example.com', 'ACTIVE', true],
      ['new@example.com', 'INVITED', false],
      ['off@example.com', 'DEACTIVATED', false],
    ]);
  });

  it('invites an admin, who signs in with the emailed password and must change it', async () => {
    const res = await as(me)
      .post('/api/admin/users', { name: ' Grace Mukamana ', email: 'Grace@Example.com' })
      .expect(201);
    expect(res.body.user).toMatchObject({
      name: 'Grace Mukamana',
      email: 'grace@example.com',
      status: 'INVITED',
      isYou: false,
    });
    const mail = ctx.mailer.lastTo('grace@example.com')!;
    expect(mail.text).toContain('Hello Grace Mukamana,');
    const password = passwordIn(mail.text);

    const grace = await loginAsAdminWith('grace@example.com', password);
    const session = await as(grace).get('/api/auth/me').expect(200);
    expect(session.body.user).toMatchObject({
      displayName: 'Grace Mukamana',
      mustChangePassword: true,
    });
    const [log] = await ctx.db.query(
      `SELECT actor_id, metadata FROM audit_logs WHERE action = 'admin.create'`,
    );
    expect(log).toEqual({
      actor_id: await idOf('admin@example.com'),
      metadata: { via: 'invitation' },
    });
  });

  it('refuses an email already in use, and invalid input', async () => {
    await createUser(ctx.db, Role.ADMIN, 'taken@example.com');
    await createTrainee(ctx.db, { email: 'aline@example.com' });
    const admin = await as(me)
      .post('/api/admin/users', { name: 'Someone', email: 'taken@example.com' })
      .expect(409);
    expect(admin.body.code).toBe('EMAIL_TAKEN');
    const trainee = await as(me)
      .post('/api/admin/users', { name: 'Someone', email: 'aline@example.com' })
      .expect(409);
    expect(trainee.body.message).toMatch(/trainee, intern or employer/);
    await as(me).post('/api/admin/users', { name: 'X', email: 'nope' }).expect(400);
    expect(ctx.mailer.sent.filter((mail) => mail.to !== 'admin@example.com')).toHaveLength(0);
  });

  it('creates nothing when the invitation email cannot be sent', async () => {
    const send = jest.spyOn(ctx.mailer, 'send').mockRejectedValueOnce(new Error('SMTP down'));
    const res = await as(me)
      .post('/api/admin/users', { name: 'Grace Mukamana', email: 'grace@example.com' })
      .expect(503);
    expect(res.body.code).toBe('EMAIL_NOT_SENT');
    send.mockRestore();
    expect(await ctx.db.query(`SELECT 1 FROM users WHERE email = 'grace@example.com'`)).toEqual([]);
  });

  it('resends login details: the old password stops working and sessions end', async () => {
    await createUser(ctx.db, Role.ADMIN, 'eric@example.com');
    const eric = await loginAsAdmin(server, ctx.mailer, 'eric@example.com');
    const id = await idOf('eric@example.com');

    await as(me).post(`/api/admin/users/${id}/resend-login`).expect(200);
    const password = passwordIn(ctx.mailer.lastTo('eric@example.com')!.text);
    await request(server).post('/api/auth/refresh').set('Cookie', eric).expect(401);
    await request(server)
      .post('/api/auth/login/admin')
      .send({ email: 'eric@example.com', password: PASSWORD })
      .expect(401);
    await request(server)
      .post('/api/auth/login/admin')
      .send({ email: 'eric@example.com', password })
      .expect(200);
    expect(await audits('admin.resend_login')).toBe(1);
  });

  it('deactivates and reactivates another admin, never yourself', async () => {
    await createUser(ctx.db, Role.ADMIN, 'eric@example.com');
    const eric = await loginAsAdmin(server, ctx.mailer, 'eric@example.com');
    const id = await idOf('eric@example.com');

    const off = await as(me).post(`/api/admin/users/${id}/deactivate`).expect(200);
    expect(off.body.user.status).toBe('DEACTIVATED');
    await request(server).post('/api/auth/refresh').set('Cookie', eric).expect(401);
    const again = await as(me).post(`/api/admin/users/${id}/deactivate`).expect(409);
    expect(again.body.code).toBe('INVALID_STATUS');
    await as(me).post(`/api/admin/users/${id}/resend-login`).expect(409);

    const on = await as(me).post(`/api/admin/users/${id}/reactivate`).expect(200);
    expect(on.body.user.status).toBe('ACTIVE');

    const self = await idOf('admin@example.com');
    await as(me).post(`/api/admin/users/${self}/deactivate`).expect(409);
    await as(me).post(`/api/admin/users/${self}/resend-login`).expect(409);
    expect(await audits('admin.deactivate')).toBe(1);
    expect(await audits('admin.reactivate')).toBe(1);
  });

  it('only acts on staff accounts', async () => {
    const employer = await createUser(ctx.db, Role.EMPLOYER, 'hr@example.com');
    await as(me).post(`/api/admin/users/${employer.id}/deactivate`).expect(404);
  });

  it('updates your own name, shown as your display name', async () => {
    const res = await as(me).patch('/api/admin/account', { name: 'Diane Uwimana' }).expect(200);
    expect(res.body.user).toMatchObject({ name: 'Diane Uwimana', isYou: true });
    const session = await as(me).get('/api/auth/me').expect(200);
    expect(session.body.user.displayName).toBe('Diane Uwimana');
    await as(me).patch('/api/admin/account', { name: 'D' }).expect(400);
  });

  it('shows the security settings the API enforces', async () => {
    const res = await as(me).get('/api/admin/settings/security').expect(200);
    expect(res.body).toEqual({
      adminLoginCode: true,
      idleMinutes: expect.any(Number),
      rememberDays: expect.any(Number),
      lockAfterAttempts: 5,
      lockMinutes: 15,
    });
  });

  describe('change password', () => {
    it('needs the current password, keeps this session and ends the others', async () => {
      const other = await loginAsAdmin(server, ctx.mailer);
      const wrong = await as(me)
        .post('/api/auth/password/change', {
          currentPassword: 'Wrong2026x',
          newPassword: 'New2026xy',
        })
        .expect(400);
      expect(wrong.body.code).toBe('INVALID_CREDENTIALS');

      await as(me)
        .post('/api/auth/password/change', { currentPassword: PASSWORD, newPassword: 'New2026xy' })
        .expect(200);
      await as(me).get('/api/auth/me').expect(200);
      await request(server).post('/api/auth/refresh').set('Cookie', other).expect(401);
      await request(server)
        .post('/api/auth/login/admin')
        .send({ email: 'admin@example.com', password: 'New2026xy' })
        .expect(200);
      expect(await audits('auth.admin_password_change')).toBe(1);
    });

    it('the first-login endpoint no longer works once a password is set', async () => {
      const res = await as(me).post('/api/auth/password', { newPassword: 'New2026xy' }).expect(409);
      expect(res.body.code).toBe('CONFLICT');
    });
  });

  async function loginAsAdminWith(email: string, password: string) {
    const step1 = await request(server)
      .post('/api/auth/login/admin')
      .send({ email, password })
      .expect(200);
    const code = /\b(\d{6})\b/.exec(ctx.mailer.lastTo(email)?.subject ?? '')?.[1];
    const step2 = await request(server)
      .post('/api/auth/login/admin/verify')
      .send({ challengeId: step1.body.challenge.challengeId, code })
      .expect(200);
    return cookiesFrom(step2.headers['set-cookie']);
  }
});
