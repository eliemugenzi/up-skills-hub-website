import { LOGIN_MAX_ATTEMPTS, Role, UserStatus } from '@up-skills-hub/shared';
import request from 'supertest';
import { type App } from 'supertest/types';
import { type DataSource } from 'typeorm';
import { AuthService } from '../src/modules/auth/auth.service';
import {
  cookiesFrom,
  createTestApp,
  createTrainee,
  createUser,
  type FakeMailer,
  PASSWORD,
  resetDatabase,
  type TestApp,
} from './test-app';

describe('Auth (e2e)', () => {
  let ctx: TestApp;
  let server: App;
  let db: DataSource;
  let mailer: FakeMailer;

  beforeAll(async () => {
    ctx = await createTestApp();
    server = ctx.app.getHttpServer();
    db = ctx.db;
    mailer = ctx.mailer;
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  beforeEach(async () => {
    await resetDatabase(db);
    mailer.sent.length = 0;
  });

  const loginTrainee = (memberId: string, password = PASSWORD, remember = false) =>
    request(server).post('/api/auth/login/trainee').send({ memberId, password, remember });

  describe('POST /api/auth/login/trainee (FR-AUTH-01, FR-AUTH-07)', () => {
    it('signs in with a Trainee ID and sets httpOnly cookies', async () => {
      await createTrainee(db);
      const res = await loginTrainee('ush-2026-0001').expect(200);
      expect(res.body.user).toMatchObject({
        role: 'TRAINEE',
        memberId: 'USH-2026-0001',
        memberKind: 'TRAINEE',
        mustChangePassword: false,
      });
      expect(res.body.user).not.toHaveProperty('passwordHash');
      const cookies = res.headers['set-cookie'] as unknown as string[];
      expect(cookies.find((c) => c.startsWith('ush_access='))).toMatch(/HttpOnly/);
      // Without "Remember me" the refresh cookie ends with the browser session.
      expect(cookies.find((c) => c.startsWith('ush_refresh='))).not.toMatch(/Max-Age/);
    });

    it('signs in interns with their Intern ID', async () => {
      await createTrainee(db, { memberId: 'USH-INT-2026-0001' });
      const res = await loginTrainee('USH-INT-2026-0001').expect(200);
      expect(res.body.user.memberKind).toBe('INTERN');
    });

    it('keeps the session for 30 days with "Remember me"', async () => {
      await createTrainee(db);
      const res = await loginTrainee('USH-2026-0001', PASSWORD, true).expect(200);
      const refresh = (res.headers['set-cookie'] as unknown as string[]).find((c) =>
        c.startsWith('ush_refresh='),
      );
      expect(refresh).toMatch(/Max-Age=2592000/);
    });

    it('counts down attempts and locks after five failures', async () => {
      await createTrainee(db);
      for (let attempt = 1; attempt < LOGIN_MAX_ATTEMPTS; attempt += 1) {
        const res = await loginTrainee('USH-2026-0001', 'wrong-1').expect(401);
        expect(res.body).toMatchObject({
          code: 'INVALID_CREDENTIALS',
          details: { attemptsLeft: LOGIN_MAX_ATTEMPTS - attempt },
        });
      }
      const locked = await loginTrainee('USH-2026-0001', 'wrong-1').expect(429);
      expect(locked.body).toMatchObject({
        code: 'ACCOUNT_LOCKED',
        details: { retryAfterMinutes: 15 },
      });
      // Even the right password is refused while locked.
      await loginTrainee('USH-2026-0001').expect(429);
    });

    it('signs in with the new ID in any case, or the old one (FR-ID-04/05)', async () => {
      const user = await createTrainee(db, { memberId: 'USH-2026-TRA-FD-0001' });
      await db.query(
        `UPDATE trainee_profiles SET legacy_member_id = 'USH-2026-0001' WHERE user_id = $1`,
        [user.id],
      );
      const current = await loginTrainee('ush-2026-tra-fd-0001').expect(200);
      expect(current.body.user.memberId).toBe('USH-2026-TRA-FD-0001');
      const legacy = await loginTrainee('USH-2026-0001').expect(200);
      expect(legacy.body.user.memberId).toBe('USH-2026-TRA-FD-0001');
    });

    it('locks the account once, whichever of its IDs was typed', async () => {
      const user = await createTrainee(db, { memberId: 'USH-2026-TRA-FD-0001' });
      await db.query(
        `UPDATE trainee_profiles SET legacy_member_id = 'USH-2026-0001' WHERE user_id = $1`,
        [user.id],
      );
      for (let attempt = 1; attempt < LOGIN_MAX_ATTEMPTS; attempt += 1) {
        const id = attempt % 2 ? 'USH-2026-0001' : 'USH-2026-TRA-FD-0001';
        await loginTrainee(id, 'wrong-1').expect(401);
      }
      await loginTrainee('USH-2026-0001', 'wrong-1').expect(429);
      await loginTrainee('USH-2026-TRA-FD-0001').expect(429);
    });

    it('answers the same for an unknown ID, without revealing it', async () => {
      const res = await loginTrainee('USH-2026-0999', 'whatever').expect(401);
      expect(res.body).toMatchObject({ code: 'INVALID_CREDENTIALS', details: { attemptsLeft: 4 } });
    });

    it('refuses deactivated accounts (FR-AUTH-10)', async () => {
      await createTrainee(db, { status: UserStatus.DEACTIVATED });
      const res = await loginTrainee('USH-2026-0001').expect(403);
      expect(res.body.code).toBe('ACCOUNT_DEACTIVATED');
    });

    it('rejects a malformed ID with 400', async () => {
      await loginTrainee('not-an-id').expect(400);
    });
  });

  describe('POST /api/auth/login/employer (FR-AUTH-04)', () => {
    it('signs in an approved employer by email', async () => {
      await createUser(db, Role.EMPLOYER, 'hr@example.com');
      const res = await request(server)
        .post('/api/auth/login/employer')
        .send({ email: 'HR@example.com', password: PASSWORD })
        .expect(200);
      expect(res.body.user).toMatchObject({ role: 'EMPLOYER', displayName: 'Test Contact' });
    });

    it('does not sign trainees in through the employer form', async () => {
      await createTrainee(db, { email: 'trainee@example.com' });
      await request(server)
        .post('/api/auth/login/employer')
        .send({ email: 'trainee@example.com', password: PASSWORD })
        .expect(401);
    });
  });

  describe('Admin login with an emailed code (FR-AUTH-09)', () => {
    it('signs in only after the emailed code', async () => {
      await createUser(db, Role.ADMIN, 'admin@example.com');
      const step1 = await request(server)
        .post('/api/auth/login/admin')
        .send({ email: 'admin@example.com', password: PASSWORD })
        .expect(200);
      expect(step1.headers['set-cookie']).toBeUndefined();
      expect(step1.body).toMatchObject({
        step: 'CODE_SENT',
        user: null,
        challenge: { maskedEmail: 'a***@example.com', expiresInMinutes: 10 },
      });
      const { challengeId } = step1.body.challenge;
      const code = /\b(\d{6})\b/.exec(mailer.lastTo('admin@example.com')!.subject)![1];

      const wrong = code === '000000' ? '111111' : '000000';
      const bad = await request(server)
        .post('/api/auth/login/admin/verify')
        .send({ challengeId, code: wrong })
        .expect(401);
      expect(bad.body.code).toBe('INVALID_CODE');

      const ok = await request(server)
        .post('/api/auth/login/admin/verify')
        .send({ challengeId, code })
        .expect(200);
      expect(ok.body.user.role).toBe('ADMIN');

      // A code works once.
      await request(server)
        .post('/api/auth/login/admin/verify')
        .send({ challengeId, code })
        .expect(401);

      const [audit] = await db.query(`SELECT action FROM audit_logs`);
      expect(audit).toEqual({ action: 'auth.admin_login' });
    });

    it('signs in after the password alone while ADMIN_LOGIN_CODE=OFF', async () => {
      const auth = ctx.app.get(AuthService);
      jest.spyOn(auth, 'adminLoginCodeRequired', 'get').mockReturnValue(false);
      try {
        await createUser(db, Role.ADMIN, 'admin@example.com');
        const res = await request(server)
          .post('/api/auth/login/admin')
          .send({ email: 'admin@example.com', password: PASSWORD })
          .expect(200);
        expect(res.body).toMatchObject({ step: 'SIGNED_IN', challenge: null });
        expect(res.body.user.role).toBe('ADMIN');
        expect(mailer.sent).toHaveLength(0);

        const me = await request(server)
          .get('/api/auth/me')
          .set('Cookie', cookiesFrom(res.headers['set-cookie']))
          .expect(200);
        expect(me.body.user.role).toBe('ADMIN');

        const [audit] = await db.query(`SELECT action, metadata FROM audit_logs`);
        expect(audit).toEqual({ action: 'auth.admin_login', metadata: { withoutCode: true } });

        // The password is still checked.
        await request(server)
          .post('/api/auth/login/admin')
          .send({ email: 'admin@example.com', password: 'wrong-password-1' })
          .expect(401);
      } finally {
        jest.restoreAllMocks();
      }
    });

    it('does not send a code to non-admins', async () => {
      await createUser(db, Role.EMPLOYER, 'hr@example.com');
      await request(server)
        .post('/api/auth/login/admin')
        .send({ email: 'hr@example.com', password: PASSWORD })
        .expect(401);
      expect(mailer.sent).toHaveLength(0);
    });
  });

  describe('Sessions', () => {
    it('GET /api/auth/me needs a login', async () => {
      const res = await request(server).get('/api/auth/me').expect(401);
      expect(res.body.code).toBe('UNAUTHORIZED');
    });

    it('rotates the refresh token and ends the session when an old one is replayed', async () => {
      await createTrainee(db);
      const login = await loginTrainee('USH-2026-0001').expect(200);
      const first = cookiesFrom(login.headers['set-cookie']);

      const refreshed = await request(server)
        .post('/api/auth/refresh')
        .set('Cookie', first)
        .expect(200);
      const second = cookiesFrom(refreshed.headers['set-cookie']);
      expect(second).not.toEqual(first);

      // Replaying the first token revokes the session, so the second stops working too.
      await request(server).post('/api/auth/refresh').set('Cookie', first).expect(401);
      await request(server).post('/api/auth/refresh').set('Cookie', second).expect(401);
    });

    it('logs out and revokes the refresh token', async () => {
      await createTrainee(db);
      const cookie = cookiesFrom((await loginTrainee('USH-2026-0001')).headers['set-cookie']);
      const res = await request(server).post('/api/auth/logout').set('Cookie', cookie).expect(200);
      expect((res.headers['set-cookie'] as unknown as string[]).join()).toMatch(/ush_access=;/);
      await request(server).post('/api/auth/refresh').set('Cookie', cookie).expect(401);
    });

    it('enforces roles (FR-AUTH-08)', async () => {
      await createTrainee(db);
      const cookie = cookiesFrom((await loginTrainee('USH-2026-0001')).headers['set-cookie']);
      await request(server).get('/api/probe/any').set('Cookie', cookie).expect(200);
      const res = await request(server).get('/api/probe/admin').set('Cookie', cookie).expect(403);
      expect(res.body.code).toBe('FORBIDDEN');
    });
  });

  describe('First login (FR-AUTH-03)', () => {
    it('holds the user until they set a new password', async () => {
      await createTrainee(db, { mustChangePassword: true });
      const login = await loginTrainee('USH-2026-0001').expect(200);
      expect(login.body.user.mustChangePassword).toBe(true);
      const cookie = cookiesFrom(login.headers['set-cookie']);

      const held = await request(server).get('/api/probe/any').set('Cookie', cookie).expect(403);
      expect(held.body.code).toBe('PASSWORD_CHANGE_REQUIRED');
      await request(server).get('/api/auth/me').set('Cookie', cookie).expect(200);

      await request(server)
        .post('/api/auth/password')
        .set('Cookie', cookie)
        .send({ newPassword: 'short' })
        .expect(400);

      const changed = await request(server)
        .post('/api/auth/password')
        .set('Cookie', cookie)
        .send({ newPassword: 'NewPass2026' })
        .expect(200);
      expect(changed.body.user.mustChangePassword).toBe(false);
      const fresh = cookiesFrom(changed.headers['set-cookie']);
      await request(server).get('/api/probe/any').set('Cookie', fresh).expect(200);

      await loginTrainee('USH-2026-0001', PASSWORD).expect(401);
      await loginTrainee('USH-2026-0001', 'NewPass2026').expect(200);
    });

    it('needs a login', async () => {
      await request(server)
        .post('/api/auth/password')
        .send({ newPassword: 'NewPass2026' })
        .expect(401);
    });
  });

  describe('Forgot and reset password (FR-AUTH-06)', () => {
    const resetTokenFrom = (to: string) =>
      /token=([A-Za-z0-9_-]{43})/.exec(mailer.lastTo(to)!.text)![1];

    it('emails a link for a trainee ID and resets the password', async () => {
      await createTrainee(db, { email: 'aline@example.com' });
      const session = cookiesFrom((await loginTrainee('USH-2026-0001')).headers['set-cookie']);
      await request(server)
        .post('/api/auth/forgot-password')
        .send({ as: 'TRAINEE', identifier: 'USH-2026-0001' })
        .expect(200, { ok: true });
      const token = resetTokenFrom('aline@example.com');

      await request(server)
        .post('/api/auth/reset-password/check')
        .send({ token })
        .expect(200, { status: 'VALID' });
      await request(server)
        .post('/api/auth/reset-password')
        .send({ token, newPassword: 'Reset2026x' })
        .expect(200);

      await loginTrainee('USH-2026-0001', 'Reset2026x').expect(200);
      // The reset signed out existing sessions, and the link works only once.
      await request(server).post('/api/auth/refresh').set('Cookie', session).expect(401);
      const reused = await request(server)
        .post('/api/auth/reset-password')
        .send({ token, newPassword: 'Again2026x' })
        .expect(400);
      expect(reused.body.code).toBe('TOKEN_INVALID');
    });

    it('lets staff reset by email; the next sign-in still needs the emailed code', async () => {
      await createUser(db, Role.ADMIN, 'staff@example.com');
      await request(server)
        .post('/api/auth/forgot-password')
        .send({ as: 'ADMIN', identifier: 'Staff@Example.com' })
        .expect(200, { ok: true });
      const text = mailer.lastTo('staff@example.com')!.text;
      // The link sends staff back to the staff sign-in page afterwards.
      expect(text).toMatch(/reset-password\?token=[A-Za-z0-9_-]{43}&for=staff/);
      const token = resetTokenFrom('staff@example.com');
      await request(server)
        .post('/api/auth/reset-password')
        .send({ token, newPassword: 'StaffReset2026' })
        .expect(200);

      const login = await request(server)
        .post('/api/auth/login/admin')
        .send({ email: 'staff@example.com', password: 'StaffReset2026' })
        .expect(200);
      expect(login.body).toMatchObject({ step: 'CODE_SENT', user: null });
      const [audit] = await db.query(
        `SELECT action FROM audit_logs WHERE action = 'auth.admin_password_reset'`,
      );
      expect(audit).toEqual({ action: 'auth.admin_password_reset' });
    });

    it('does not treat a trainee or employer email as a staff account', async () => {
      await createUser(db, Role.EMPLOYER, 'hr@example.com');
      await request(server)
        .post('/api/auth/forgot-password')
        .send({ as: 'ADMIN', identifier: 'hr@example.com' })
        .expect(200, { ok: true });
      expect(mailer.sent).toHaveLength(0);
    });

    it('answers the same for unknown accounts and sends nothing', async () => {
      await request(server)
        .post('/api/auth/forgot-password')
        .send({ as: 'EMPLOYER', identifier: 'nobody@example.com' })
        .expect(200, { ok: true });
      expect(mailer.sent).toHaveLength(0);
    });

    it('reports expired links', async () => {
      await createUser(db, Role.EMPLOYER, 'hr@example.com');
      await request(server)
        .post('/api/auth/forgot-password')
        .send({ as: 'EMPLOYER', identifier: 'hr@example.com' })
        .expect(200);
      const token = resetTokenFrom('hr@example.com');
      await db.query(`UPDATE password_reset_tokens SET expires_at = now() - interval '1 second'`);

      await request(server)
        .post('/api/auth/reset-password/check')
        .send({ token })
        .expect(200, { status: 'EXPIRED' });
      const res = await request(server)
        .post('/api/auth/reset-password')
        .send({ token, newPassword: 'Reset2026x' })
        .expect(400);
      expect(res.body.code).toBe('TOKEN_EXPIRED');
    });
  });
});
