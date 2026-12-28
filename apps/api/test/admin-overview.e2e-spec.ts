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
  seedPrograms,
  type TestApp,
} from './test-app';

const registration = (email: string) => ({
  programs: [{ slug: 'microsoft-excel-for-business', mode: 'ONSITE' }],
  academicInternship: false,
  fullName: 'Overview Applicant',
  email,
  phone: '0788 123 456',
  gender: 'FEMALE',
  country: 'RW',
  homeAddress: 'Remera, Gasabo, Kigali',
  institution: 'University of Rwanda',
  fieldOfStudy: 'Business',
  educationLevel: 'UNIVERSITY',
  hasLaptop: true,
  referralSource: 'WHATSAPP',
  feeTerms: true,
  consent: true,
});

const kigaliToday = () => new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString().slice(0, 10);

describe('Admin overview (e2e, AD1)', () => {
  let ctx: TestApp;
  let server: App;
  let admin: string;

  const submit = async (email: string) => {
    await request(server)
      .post('/api/registrations')
      .field('data', JSON.stringify(registration(email)))
      .expect(201);
    const [row] = await ctx.db.query(`SELECT id FROM registrations WHERE email = $1`, [email]);
    return row.id as string;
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
    await seedPrograms(ctx.db);
    ctx.mailer.sent.length = 0;
    await createUser(ctx.db, Role.ADMIN, 'admin@example.com');
    admin = await loginAsAdmin(server, ctx.mailer);
  });

  it('needs a login (401) and the admin role (403)', async () => {
    await request(server).get('/api/admin/overview').expect(401);
    await createTrainee(ctx.db);
    const trainee = await request(server)
      .post('/api/auth/login/trainee')
      .send({ memberId: 'USH-2026-0001', password: PASSWORD })
      .expect(200);
    await request(server)
      .get('/api/admin/overview')
      .set('Cookie', cookiesFrom(trainee.headers['set-cookie']))
      .expect(403);
  });

  it('is empty on a new platform', async () => {
    const res = await request(server).get('/api/admin/overview').set('Cookie', admin).expect(200);
    expect(res.body.queue).toEqual({
      newRegistrations: 0,
      paymentsToConfirm: 0,
      readyForAccount: 0,
      employersToApprove: 0,
      unassignedTrainees: 0,
    });
    expect(res.body.weekly).toHaveLength(12);
    expect(res.body.weekly.every((week: { count: number }) => week.count === 0)).toBe(true);
    expect(res.body.topPrograms).toEqual([]);
  });

  it('counts the queue, this month, weeks, programs and activity', async () => {
    const first = await submit('one@example.com');
    const second = await submit('two@example.com');
    await submit('three@example.com');
    await createUser(ctx.db, Role.EMPLOYER, 'pending@example.com', UserStatus.PENDING);

    // One paid, one paid and confirmed.
    for (const id of [first, second]) {
      await request(server)
        .post(`/api/admin/registrations/${id}/payment`)
        .set('Cookie', admin)
        .send({
          amount: 5000,
          method: 'MTN_MOMO',
          reference: `MP${id.slice(0, 6)}`,
          paidOn: kigaliToday(),
        })
        .expect(200);
    }
    await request(server)
      .post(`/api/admin/registrations/${second}/confirm`)
      .set('Cookie', admin)
      .expect(200);

    const res = await request(server).get('/api/admin/overview').set('Cookie', admin).expect(200);
    expect(res.body.queue).toEqual({
      newRegistrations: 1,
      paymentsToConfirm: 1,
      readyForAccount: 1,
      employersToApprove: 1,
      unassignedTrainees: 0,
    });
    expect(res.body.month).toMatchObject({
      registrations: 3,
      registrationsLastMonth: 0,
      feesRecorded: 10000,
      feesCount: 2,
    });
    expect(res.body.weekly.at(-1).count).toBe(3);
    expect(res.body.topPrograms).toEqual([{ name: 'Microsoft Excel for Business', count: 3 }]);
    expect(res.body.activity[0]).toMatchObject({
      action: 'registration.confirm',
      actor: 'admin',
      subject: 'Overview Applicant',
    });
    expect(
      res.body.activity.some((line: { action: string }) => line.action.startsWith('auth.')),
    ).toBe(false);
  });
});
