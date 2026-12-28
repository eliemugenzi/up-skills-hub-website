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
  seedPrograms,
  type TestApp,
} from './test-app';

describe('Dashboard homes and internship stages (e2e, AD3–AD5)', () => {
  let ctx: TestApp;
  let server: App;
  let admin: string;

  const loginTrainee = async (memberId: string, password = PASSWORD) =>
    cookiesFrom(
      (
        await request(server)
          .post('/api/auth/login/trainee')
          .send({ memberId, password })
          .expect(200)
      ).headers['set-cookie'],
    );
  const loginEmployer = async (email: string) =>
    cookiesFrom(
      (
        await request(server)
          .post('/api/auth/login/employer')
          .send({ email, password: PASSWORD })
          .expect(200)
      ).headers['set-cookie'],
    );
  /** First login: sign in with the emailed password and set a new one, as the web app does. */
  const firstLogin = async (memberId: string, email: string) => {
    const temporary = await loginTrainee(memberId, temporaryPassword(email));
    const changed = await request(server)
      .post('/api/auth/password')
      .set('Cookie', temporary)
      .send({ newPassword: 'NewPass2026' })
      .expect(200);
    return cookiesFrom(changed.headers['set-cookie']);
  };
  const temporaryPassword = (email: string) =>
    /Temporary password: (\S+)/.exec(ctx.mailer.lastTo(email)?.text ?? '')![1]!;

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

  describe('access', () => {
    it('GET /api/trainee/home needs a login and the trainee role', async () => {
      await request(server).get('/api/trainee/home').expect(401);
      await request(server).get('/api/trainee/home').set('Cookie', admin).expect(403);
      await createUser(ctx.db, Role.EMPLOYER, 'boss@example.com');
      const employer = await loginEmployer('boss@example.com');
      await request(server).get('/api/trainee/home').set('Cookie', employer).expect(403);
    });

    it('GET /api/employer/home needs a login and the employer role', async () => {
      await request(server).get('/api/employer/home').expect(401);
      await request(server).get('/api/employer/home').set('Cookie', admin).expect(403);
      await createTrainee(ctx.db);
      const trainee = await loginTrainee('USH-2026-0001');
      await request(server).get('/api/employer/home').set('Cookie', trainee).expect(403);
    });

    it('PUT the stage needs the admin role', async () => {
      const id = '00000000-0000-4000-8000-000000000000';
      const url = `/api/admin/trainees/${id}/enrolments/${id}/stage`;
      await request(server).put(url).send({ stage: 1 }).expect(401);
      await createTrainee(ctx.db);
      const trainee = await loginTrainee('USH-2026-0001');
      await request(server).put(url).set('Cookie', trainee).send({ stage: 1 }).expect(403);
    });
  });

  it('a trainee sees only their own programs with fee and start date', async () => {
    const created = await request(server)
      .post('/api/admin/trainees')
      .set('Cookie', admin)
      .send({
        fullName: 'Home Trainee',
        email: 'home@example.com',
        phone: '0788 555 123',
        programs: [{ slug: 'frontend-development', mode: 'ONSITE' }],
        academicInternship: false,
      })
      .expect(201);
    await createTrainee(ctx.db, { memberId: 'USH-2026-0900', email: 'other@example.com' });

    const cookies = await firstLogin(created.body.memberId, 'home@example.com');
    const res = await request(server).get('/api/trainee/home').set('Cookie', cookies).expect(200);
    expect(res.body).toMatchObject({
      memberId: created.body.memberId,
      kind: 'TRAINEE',
      fullName: 'Home Trainee',
      recommendationLetter: false,
    });
    expect(res.body.programs).toEqual([
      expect.objectContaining({
        slug: 'frontend-development',
        name: 'Frontend Development',
        internship: false,
        mode: 'ONSITE',
        status: 'ACTIVE',
        durationValue: 3,
        durationUnit: 'MONTHS',
        fee: 70000,
        paymentFrequency: 'MONTHLY',
        stage: null,
      }),
    ]);
  });

  it('an admin moves an intern along the internship; the intern sees the stage', async () => {
    const created = await request(server)
      .post('/api/admin/trainees')
      .set('Cookie', admin)
      .send({
        fullName: 'Home Intern',
        email: 'intern@example.com',
        phone: '0788 555 124',
        programs: [],
        academicInternship: true,
        internshipTrack: 'ICT',
      })
      .expect(201);
    const detail = await request(server)
      .get(`/api/admin/trainees/${created.body.id}`)
      .set('Cookie', admin)
      .expect(200);
    const enrolment = detail.body.trainee.enrolments[0];
    expect(enrolment).toMatchObject({ internship: true, stage: null });
    const url = `/api/admin/trainees/${created.body.id}/enrolments/${enrolment.id}/stage`;

    await request(server).put(url).set('Cookie', admin).send({ stage: 0 }).expect(400);
    const moved = await request(server)
      .put(url)
      .set('Cookie', admin)
      .send({ stage: 3 })
      .expect(200);
    expect(moved.body.trainee.enrolments[0].stage).toBe(3);
    expect(moved.body.trainee.activity[0]).toMatchObject({
      action: 'trainee.set_stage',
      detail: 'Stage 3',
    });

    const cookies = await firstLogin(created.body.memberId, 'intern@example.com');
    const home = await request(server).get('/api/trainee/home').set('Cookie', cookies).expect(200);
    expect(home.body.kind).toBe('INTERN');
    expect(home.body.programs[0]).toMatchObject({ internship: true, stage: 3 });

    await request(server).put(url).set('Cookie', admin).send({ stage: null }).expect(200);
  });

  it('refuses a stage on a program that is not the internship', async () => {
    const created = await request(server)
      .post('/api/admin/trainees')
      .set('Cookie', admin)
      .send({
        fullName: 'Course Trainee',
        email: 'course@example.com',
        phone: '0788 555 125',
        programs: [{ slug: 'frontend-development', mode: 'ONLINE' }],
        academicInternship: false,
      })
      .expect(201);
    const detail = await request(server)
      .get(`/api/admin/trainees/${created.body.id}`)
      .set('Cookie', admin);
    const enrolmentId = detail.body.trainee.enrolments[0].id;
    await request(server)
      .put(`/api/admin/trainees/${created.body.id}/enrolments/${enrolmentId}/stage`)
      .set('Cookie', admin)
      .send({ stage: 2 })
      .expect(409);
  });

  it('an employer sees their own company', async () => {
    await createUser(ctx.db, Role.EMPLOYER, 'boss@example.com');
    const cookies = await loginEmployer('boss@example.com');
    const res = await request(server).get('/api/employer/home').set('Cookie', cookies).expect(200);
    expect(res.body).toMatchObject({
      name: 'Test Employer Ltd',
      type: 'COMPANY',
      contactPerson: 'Test Contact',
      email: 'boss@example.com',
    });
  });
});
