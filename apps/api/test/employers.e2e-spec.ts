import request from 'supertest';
import { type App } from 'supertest/types';
import { createTestApp, resetDatabase, type TestApp } from './test-app';

describe('POST /api/employers/register (e2e, FR-AUTH-05)', () => {
  let ctx: TestApp;
  let server: App;

  const valid = {
    accountType: 'COMPANY',
    name: 'Imena Digital Ltd',
    contactPerson: 'Jean Paul Nzabonimpa',
    email: 'Info@Imena.example.com',
    phone: '0788 123 456',
    tin: '',
    companyWebsite: 'https://imena.example.com',
    description: 'We build websites and need help with frontend tasks.',
    consent: true,
  };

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
  });

  it('is public, creates a pending employer and confirms by email', async () => {
    await request(server).post('/api/employers/register').send(valid).expect(201, { ok: true });
    const [row] = await ctx.db.query(
      `SELECT u.status, u.email, u.password_hash, p.name, p.website FROM users u JOIN employer_profiles p ON p.user_id = u.id`,
    );
    expect(row).toEqual({
      status: 'PENDING',
      email: 'info@imena.example.com',
      password_hash: null,
      name: 'Imena Digital Ltd',
      website: 'https://imena.example.com',
    });
    expect(ctx.mailer.sent[0]?.to).toBe('info@imena.example.com');

    // Pending employers cannot log in (they have no password until approved).
    await request(server)
      .post('/api/auth/login/employer')
      .send({ email: 'info@imena.example.com', password: 'anything1' })
      .expect(401);
  });

  it('refuses an email that already has an account', async () => {
    await request(server).post('/api/employers/register').send(valid).expect(201);
    const res = await request(server).post('/api/employers/register').send(valid).expect(409);
    expect(res.body.code).toBe('EMAIL_TAKEN');
  });

  it('validates the form and requires consent', async () => {
    const res = await request(server)
      .post('/api/employers/register')
      .send({ ...valid, consent: false, phone: '123' })
      .expect(400);
    expect(res.body.code).toBe('VALIDATION_FAILED');
  });
});
