import { ErrorCode, Role } from '@up-skills-hub/shared';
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
  seedPrograms,
  seedSiteContent,
  type TestApp,
} from './test-app';

const inHours = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();

describe('Maintenance mode (e2e, S5)', () => {
  let ctx: TestApp;
  let server: App;
  let admin: string;

  beforeAll(async () => {
    ctx = await createTestApp();
    server = ctx.app.getHttpServer();
  });
  afterAll(async () => {
    await ctx.app.close();
  });
  beforeEach(async () => {
    await resetDatabase(ctx.db);
    await seedSiteContent(ctx.db);
    await seedPrograms(ctx.db);
    ctx.mailer.sent.length = 0;
    await createUser(ctx.db, Role.ADMIN, 'admin@example.com');
    admin = await loginAsAdmin(server, ctx.mailer);
  });
  afterEach(async () => {
    // Clears the service's cache too, so no later suite starts in maintenance.
    await request(server)
      .put('/api/admin/settings/maintenance')
      .set('Cookie', admin)
      .send({ enabled: false, until: null, notes: [] });
  });

  it('is admin-only to change, public to read', async () => {
    await createTrainee(ctx.db);
    const trainee = cookiesFrom(
      (
        await request(server)
          .post('/api/auth/login/trainee')
          .send({ memberId: 'USH-2026-0001', password: PASSWORD })
          .expect(200)
      ).headers['set-cookie'],
    );
    await request(server).get('/api/admin/settings/maintenance').expect(401);
    await request(server).get('/api/admin/settings/maintenance').set('Cookie', trainee).expect(403);
    await request(server).put('/api/admin/settings/maintenance').set('Cookie', trainee).expect(403);
    const res = await request(server).get('/api/status').expect(200);
    expect(res.body.maintenance).toEqual({ enabled: false, until: null, notes: [] });
  });

  it('validates the return time', async () => {
    for (const until of [inHours(-1), inHours(100)]) {
      await request(server)
        .put('/api/admin/settings/maintenance')
        .set('Cookie', admin)
        .send({ enabled: true, until, notes: [] })
        .expect(400);
    }
  });

  it('turns everyone but admins away while it is on', async () => {
    await createTrainee(ctx.db);
    const until = inHours(2);
    const saved = await request(server)
      .put('/api/admin/settings/maintenance')
      .set('Cookie', admin)
      .send({ enabled: true, until, notes: ['Faster search', ''] })
      .expect(200);
    expect(saved.body.maintenance).toMatchObject({ enabled: true, notes: ['Faster search'] });

    const status = await request(server).get('/api/status').expect(200);
    expect(status.body.maintenance).toMatchObject({ enabled: true, notes: ['Faster search'] });

    // Visitors and other roles: 503, even to sign in.
    const blocked = await request(server).get('/api/programs').expect(503);
    expect(blocked.body.code).toBe(ErrorCode.MAINTENANCE);
    await request(server)
      .post('/api/auth/login/trainee')
      .send({ memberId: 'USH-2026-0001', password: PASSWORD })
      .expect(503);

    // Open: health, the site content, and admins everywhere (public routes too).
    await request(server).get('/api/site-content').expect(200);
    await request(server).get('/api/programs').set('Cookie', admin).expect(200);
    await request(server).get('/api/admin/settings/maintenance').set('Cookie', admin).expect(200);

    // An admin can still sign in.
    await createUser(ctx.db, Role.ADMIN, 'second@example.com');
    await loginAsAdmin(server, ctx.mailer, 'second@example.com');

    await request(server)
      .put('/api/admin/settings/maintenance')
      .set('Cookie', admin)
      .send({ enabled: false, until: null, notes: [] })
      .expect(200);
    await request(server).get('/api/programs').expect(200);
    const audit = (await ctx.db.query(
      `SELECT action FROM audit_logs WHERE action LIKE 'settings.maintenance.%' ORDER BY created_at`,
    )) as { action: string }[];
    expect(audit.map((row) => row.action)).toEqual([
      'settings.maintenance.on',
      'settings.maintenance.off',
    ]);
  });
});
