import { Role } from '@up-skills-hub/shared';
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

const request1 = {
  accountType: 'COMPANY',
  name: 'Imena Digital Ltd',
  contactPerson: 'Jean Paul Nzabonimpa',
  email: 'info@imena.example.com',
  phone: '0788 123 456',
  tin: '104892310',
  companyWebsite: 'https://imena.example.com',
  description: 'We build websites and need help with frontend tasks.',
  consent: true,
};
const request2 = {
  ...request1,
  accountType: 'INDIVIDUAL',
  name: 'Clarisse Uwimbabazi',
  contactPerson: 'Clarisse Uwimbabazi',
  email: 'clarisse@example.com',
  tin: '',
  companyWebsite: '',
  description: 'Fresh produce delivery that needs a simple ordering storefront.',
};
const REASON = 'We could not confirm the company TIN with RDB.';

/** The temporary password in an approval or new-password email. */
function passwordIn(text: string | undefined): string {
  const match = /Temporary password:?\s*(\S+)/.exec(text ?? '');
  if (!match?.[1]) throw new Error(`No password in: ${text}`);
  return match[1];
}

describe('Admin employer approvals (e2e, FR-ADM-02, FR-AUTH-04)', () => {
  let ctx: TestApp;
  let server: App;
  let admin: string;

  const as = (cookies: string) => ({
    get: (url: string) => request(server).get(url).set('Cookie', cookies),
    post: (url: string, body: object = {}) =>
      request(server).post(url).set('Cookie', cookies).send(body),
  });
  const register = (body: object) =>
    request(server).post('/api/employers/register').send(body).expect(201);
  const idOf = async (email: string) =>
    (
      await ctx.db.query(
        `SELECT p.id FROM employer_profiles p JOIN users u ON u.id = p.user_id WHERE u.email = $1`,
        [email],
      )
    )[0].id as string;
  const loginEmployer = (email: string, password: string) =>
    request(server).post('/api/auth/login/employer').send({ email, password });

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
    admin = await loginAsAdmin(server, ctx.mailer);
    await register(request1);
    await register(request2);
    ctx.mailer.sent.length = 0;
  });

  describe('access', () => {
    const id = '00000000-0000-4000-8000-000000000000';
    const endpoints: [string, string][] = [
      ['get', '/api/admin/employers'],
      ['get', `/api/admin/employers/${id}`],
      ['post', `/api/admin/employers/${id}/approve`],
      ['post', `/api/admin/employers/${id}/reject`],
      ['post', `/api/admin/employers/${id}/deactivate`],
      ['post', `/api/admin/employers/${id}/reactivate`],
      ['post', `/api/admin/employers/${id}/resend-login`],
    ];

    it.each(endpoints)(
      '%s %s needs a login (401) and the admin role (403)',
      async (method, url) => {
        await request(server)[method as 'get'](url).expect(401);
        await createTrainee(ctx.db);
        const trainee = await request(server)
          .post('/api/auth/login/trainee')
          .send({ memberId: 'USH-2026-0001', password: PASSWORD })
          .expect(200);
        await request(server)
          [method as 'get'](url)
          .set('Cookie', cookiesFrom(trainee.headers['set-cookie']))
          .expect(403);
      },
    );
  });

  it('lists pending requests oldest first, with counts per tab and search', async () => {
    const res = await as(admin).get('/api/admin/employers').expect(200);
    expect(res.body.counts).toEqual({ PENDING: 2, APPROVED: 0, REJECTED: 0, DEACTIVATED: 0 });
    expect(res.body.total).toBe(2);
    expect(res.body.employers.map((e: { name: string }) => e.name)).toEqual([
      'Imena Digital Ltd',
      'Clarisse Uwimbabazi',
    ]);
    expect(res.body.employers[0]).toMatchObject({
      type: 'COMPANY',
      status: 'PENDING',
      tin: '104892310',
      email: 'info@imena.example.com',
      approvedBy: null,
    });

    const search = await as(admin).get('/api/admin/employers?q=clarisse').expect(200);
    expect(search.body.employers).toHaveLength(1);
    const approved = await as(admin).get('/api/admin/employers?status=APPROVED').expect(200);
    expect(approved.body.employers).toEqual([]);
    await as(admin).get('/api/admin/employers?status=ACTIVE').expect(400);
  });

  it('approves: activates, emails a temporary password that must be changed, audits', async () => {
    const id = await idOf(request1.email);
    const res = await as(admin).post(`/api/admin/employers/${id}/approve`).expect(200);
    expect(res.body.employer).toMatchObject({ status: 'APPROVED', approvedBy: 'admin' });
    expect(res.body.employer.activity.map((line: { action: string }) => line.action)).toEqual([
      'employer.approve',
      'employer.request',
    ]);

    const mail = ctx.mailer.lastTo(request1.email);
    expect(mail?.subject).toBe('Your employer account is approved');
    const password = passwordIn(mail?.text);
    const login = await loginEmployer(request1.email, password).expect(200);
    expect(login.body.user.mustChangePassword).toBe(true);

    // Approving twice is refused.
    const again = await as(admin).post(`/api/admin/employers/${id}/approve`).expect(409);
    expect(again.body.code).toBe('INVALID_STATUS');
  });

  it('rejects with a reason that is emailed, and lets the applicant ask again', async () => {
    const id = await idOf(request2.email);
    await as(admin).post(`/api/admin/employers/${id}/reject`, { reason: 'short' }).expect(400);
    const res = await as(admin)
      .post(`/api/admin/employers/${id}/reject`, { reason: REASON })
      .expect(200);
    expect(res.body.employer).toMatchObject({ status: 'REJECTED', rejectionReason: REASON });
    expect(ctx.mailer.lastTo(request2.email)?.text).toContain(REASON);
    await as(admin).post(`/api/admin/employers/${id}/reject`, { reason: REASON }).expect(409);

    // A new request with the same email reopens it as pending.
    await register({ ...request2, description: 'Now with our RDB certificate and TIN 123456789.' });
    const detail = await as(admin).get(`/api/admin/employers/${id}`).expect(200);
    expect(detail.body.employer).toMatchObject({ status: 'PENDING', rejectionReason: null });
    expect(detail.body.employer.activity[0].action).toBe('employer.request_again');
  });

  it('deactivates (signing out), reactivates and resends login details', async () => {
    const id = await idOf(request1.email);
    await as(admin).post(`/api/admin/employers/${id}/resend-login`).expect(409);
    await as(admin).post(`/api/admin/employers/${id}/approve`).expect(200);
    const login = await loginEmployer(
      request1.email,
      passwordIn(ctx.mailer.lastTo(request1.email)?.text),
    ).expect(200);
    const employer = cookiesFrom(login.headers['set-cookie']);

    await as(admin).post(`/api/admin/employers/${id}/deactivate`).expect(200);
    await request(server).post('/api/auth/refresh').set('Cookie', employer).expect(401);
    const blocked = await loginEmployer(
      request1.email,
      passwordIn(ctx.mailer.lastTo(request1.email)?.text),
    ).expect(403);
    expect(blocked.body.code).toBe('ACCOUNT_DEACTIVATED');
    await as(admin).post(`/api/admin/employers/${id}/deactivate`).expect(409);

    await as(admin).post(`/api/admin/employers/${id}/reactivate`).expect(200);
    const resent = await as(admin).post(`/api/admin/employers/${id}/resend-login`).expect(200);
    expect(resent.body.employer.status).toBe('APPROVED');
    const mail = ctx.mailer.lastTo(request1.email);
    expect(mail?.subject).toBe('Your new Up Skills Hub login details');
    await loginEmployer(request1.email, passwordIn(mail?.text)).expect(200);

    const tabs = await as(admin).get('/api/admin/employers?status=APPROVED').expect(200);
    expect(tabs.body.counts).toEqual({ PENDING: 1, APPROVED: 1, REJECTED: 0, DEACTIVATED: 0 });
  });

  it('answers 404 for an unknown employer', async () => {
    await as(admin).get('/api/admin/employers/00000000-0000-4000-8000-000000000000').expect(404);
  });
});
