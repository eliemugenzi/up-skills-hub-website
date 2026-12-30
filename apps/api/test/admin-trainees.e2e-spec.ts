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

const year = new Date().getFullYear();

const manual = {
  fullName: 'Walk In Trainee',
  email: 'Walk.In@Example.com',
  phone: '0788 555 123',
  programs: [{ slug: 'microsoft-excel-for-business', mode: 'ONSITE' }],
  languageSlug: 'english-a1',
  languageMode: 'ONLINE',
  academicInternship: false,
};

const CSV_HEADER = 'full_name,email,phone,kind,programs,mode,internship_area';

describe('Admin trainees and interns (e2e, FR-ADM-01, FR-AUTH-02)', () => {
  let ctx: TestApp;
  let server: App;
  let admin: string;

  const as = (cookies: string) => ({
    get: (url: string) => request(server).get(url).set('Cookie', cookies),
    post: (url: string, body: object = {}) =>
      request(server).post(url).set('Cookie', cookies).send(body),
    patch: (url: string, body: object) =>
      request(server).patch(url).set('Cookie', cookies).send(body),
    delete: (url: string) => request(server).delete(url).set('Cookie', cookies),
  });
  const importCsv = (cookies: string, lines: string[], dryRun: boolean) =>
    request(server)
      .post('/api/admin/trainees/import')
      .set('Cookie', cookies)
      .field('dryRun', String(dryRun))
      .attach('file', Buffer.from([CSV_HEADER, ...lines].join('\r\n')), {
        filename: 'people.csv',
        contentType: 'text/csv',
      });
  const loginTrainee = (memberId: string, password: string) =>
    request(server).post('/api/auth/login/trainee').send({ memberId, password });
  const profileId = async (memberId: string) =>
    (await ctx.db.query(`SELECT id FROM trainee_profiles WHERE member_id = $1`, [memberId]))[0]
      .id as string;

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
    const id = '00000000-0000-4000-8000-000000000000';
    const endpoints: [string, string][] = [
      ['get', '/api/admin/trainees'],
      ['post', '/api/admin/trainees'],
      ['post', '/api/admin/trainees/bulk'],
      ['post', '/api/admin/trainees/import'],
      ['get', `/api/admin/trainees/${id}`],
      ['patch', `/api/admin/trainees/${id}`],
      ['post', `/api/admin/trainees/${id}/reset-password`],
      ['post', `/api/admin/trainees/${id}/deactivate`],
      ['post', `/api/admin/trainees/${id}/reactivate`],
      ['post', `/api/admin/trainees/${id}/enrolments/${id}/complete`],
      ['delete', `/api/admin/trainees/${id}/enrolments/${id}/complete`],
    ];

    it.each(endpoints)(
      '%s %s needs a login (401) and the admin role (403)',
      async (method, url) => {
        const call = (agent: request.Test) => agent;
        await call(request(server)[method as 'get'](url)).expect(401);
        await createTrainee(ctx.db);
        const trainee = await loginTrainee('USH-2026-0001', PASSWORD).expect(200);
        await call(
          request(server)
            [method as 'get'](url)
            .set('Cookie', cookiesFrom(trainee.headers['set-cookie'])),
        ).expect(403);
      },
    );
  });

  describe('create by hand', () => {
    it('gives accounts created at the same moment different Trainee IDs (FR-AUTH-01)', async () => {
      const results = await Promise.all(
        [1, 2, 3, 4, 5].map((n) =>
          as(admin).post('/api/admin/trainees', { ...manual, email: `same.time.${n}@example.com` }),
        ),
      );
      expect(results.map((res) => res.status)).toEqual([201, 201, 201, 201, 201]);
      const ids = results.map((res) => res.body.memberId as string).sort();
      expect(ids).toEqual([500, 501, 502, 503, 504].map((n) => `USH-${year}-TRA-MEB-000${n}`));
    });

    it('shares one number count across types, programs and years (decided 30 Dec 2026)', async () => {
      // A 4-digit ID from the first weeks, an intern from last year and another program.
      await createTrainee(ctx.db, {
        memberId: `USH-${year}-TRA-MEB-0007`,
        email: 'early@example.com',
      });
      await createTrainee(ctx.db, {
        memberId: `USH-${year - 1}-INT-ICT-000612`,
        email: 'last.year@example.com',
      });
      await createTrainee(ctx.db, {
        memberId: `USH-${year}-TRA-WD-000613`,
        email: 'wd@example.com',
      });

      const res = await as(admin).post('/api/admin/trainees', manual).expect(201);
      expect(res.body.memberId).toBe(`USH-${year}-TRA-MEB-000614`);
    });

    it('creates the account with its programs, emails the login and audits it', async () => {
      const res = await as(admin).post('/api/admin/trainees', manual).expect(201);
      expect(res.body.memberId).toBe(`USH-${year}-TRA-MEB-000500`);

      const detail = await as(admin).get(`/api/admin/trainees/${res.body.id}`).expect(200);
      expect(detail.body.trainee).toMatchObject({
        fullName: 'Walk In Trainee',
        email: 'walk.in@example.com',
        kind: 'TRAINEE',
        status: 'MUST_CHANGE_PASSWORD',
        programs: ['Microsoft Excel for Business', 'English A1'],
      });
      expect(detail.body.trainee.enrolments).toHaveLength(2);
      expect(detail.body.trainee.activity[0]).toMatchObject({
        action: 'trainee.create',
        actor: 'admin',
        detail: `USH-${year}-TRA-MEB-000500`,
      });

      const welcome = ctx.mailer.lastTo('walk.in@example.com');
      expect(welcome?.subject).toBe(`Your Up Skills Hub Trainee ID: USH-${year}-TRA-MEB-000500`);
      const password = /Temporary password: (\S+)/.exec(welcome?.text ?? '')?.[1];
      await loginTrainee(`USH-${year}-TRA-MEB-000500`, password!).expect(200);
    });

    it('gives interns an Intern ID and refuses emails already in use', async () => {
      const intern = await as(admin)
        .post('/api/admin/trainees', {
          ...manual,
          email: 'intern@example.com',
          programs: [],
          languageSlug: '',
          languageMode: undefined,
          academicInternship: true,
          internshipTrack: 'ICT',
        })
        .expect(201);
      expect(intern.body.memberId).toBe(`USH-${year}-INT-ICT-000500`);

      const taken = await as(admin)
        .post('/api/admin/trainees', { ...manual, email: 'ADMIN@example.com' })
        .expect(409);
      expect(taken.body.code).toBe('EMAIL_TAKEN');
      await as(admin)
        .post('/api/admin/trainees', { ...manual, phone: '12345', programs: [], languageSlug: '' })
        .expect(400);
    });
  });

  describe('list', () => {
    it('filters by kind, status, program and search, newest first, with the active count', async () => {
      await createTrainee(ctx.db, { memberId: 'USH-2026-0001', email: 'one@example.com' });
      await createTrainee(ctx.db, {
        memberId: 'USH-INT-2026-0001',
        email: 'intern@example.com',
        mustChangePassword: true,
      });
      await createTrainee(ctx.db, {
        memberId: 'USH-2026-0002',
        email: 'gone@example.com',
        status: UserStatus.DEACTIVATED,
      });
      const walkIn = (await as(admin).post('/api/admin/trainees', manual).expect(201)).body
        .memberId;

      const all = await as(admin).get('/api/admin/trainees').expect(200);
      expect(all.body).toMatchObject({ total: 4, page: 1, pageSize: 25, activeCount: 3 });
      expect(all.body.trainees[0].fullName).toBe('Walk In Trainee');

      const ids = async (query: string) =>
        (await as(admin).get(`/api/admin/trainees?${query}`).expect(200)).body.trainees.map(
          (t: { memberId: string }) => t.memberId,
        );
      expect(await ids('kind=INTERN')).toEqual(['USH-INT-2026-0001']);
      expect(await ids('status=DEACTIVATED')).toEqual(['USH-2026-0002']);
      expect(await ids('status=ACTIVE')).toEqual(['USH-2026-0001']);
      expect(await ids('program=microsoft-excel-for-business')).toEqual([walkIn]);
      expect(await ids('q=0788%20555')).toEqual([walkIn]);
      expect(await ids('q=int-2026')).toEqual(['USH-INT-2026-0001']);
      await as(admin).get('/api/admin/trainees?status=PENDING').expect(400);
    });
  });

  describe('account actions', () => {
    let id: string;
    beforeEach(async () => {
      await createTrainee(ctx.db, { memberId: 'USH-2026-0001', email: 'trainee@example.com' });
      id = await profileId('USH-2026-0001');
    });

    it('edits the contact details and refuses another account’s email', async () => {
      await createUser(ctx.db, Role.EMPLOYER, 'boss@example.com');
      const res = await as(admin)
        .patch(`/api/admin/trainees/${id}`, {
          fullName: 'Renamed Trainee',
          email: 'New@Example.com',
          phone: '+33 6 12 34 56 78',
        })
        .expect(200);
      expect(res.body.trainee).toMatchObject({
        fullName: 'Renamed Trainee',
        email: 'new@example.com',
        // Stored in full international form; the web app shows +33 6 12 34 56 78.
        phone: '+33612345678',
      });
      await as(admin)
        .patch(`/api/admin/trainees/${id}`, {
          fullName: 'X',
          email: 'boss@example.com',
          phone: '0788123456',
        })
        .expect(409);
    });

    it('resets the password: the old one stops working, sessions end, the new one is emailed', async () => {
      const before = await loginTrainee('USH-2026-0001', PASSWORD).expect(200);
      const cookies = cookiesFrom(before.headers['set-cookie']);

      const res = await as(admin).post(`/api/admin/trainees/${id}/reset-password`).expect(200);
      expect(res.body.trainee.status).toBe('MUST_CHANGE_PASSWORD');
      await loginTrainee('USH-2026-0001', PASSWORD).expect(401);
      await request(server).post('/api/auth/refresh').set('Cookie', cookies).expect(401);

      const mail = ctx.mailer.lastTo('trainee@example.com');
      expect(mail?.subject).toBe('Your new Up Skills Hub login details');
      const password = /Temporary password: (\S+)/.exec(mail?.text ?? '')?.[1];
      await loginTrainee('USH-2026-0001', password!).expect(200);
    });

    it('deactivates (blocking login) and reactivates, and refuses a reset while deactivated', async () => {
      await as(admin).post(`/api/admin/trainees/${id}/deactivate`).expect(200);
      const blocked = await loginTrainee('USH-2026-0001', PASSWORD).expect(403);
      expect(blocked.body.code).toBe('ACCOUNT_DEACTIVATED');
      await as(admin).post(`/api/admin/trainees/${id}/reset-password`).expect(409);

      const back = await as(admin).post(`/api/admin/trainees/${id}/reactivate`).expect(200);
      expect(back.body.trainee.status).toBe('ACTIVE');
      await loginTrainee('USH-2026-0001', PASSWORD).expect(200);

      const actions = back.body.trainee.activity.map((line: { action: string }) => line.action);
      expect(actions).toEqual(expect.arrayContaining(['trainee.deactivate', 'trainee.reactivate']));
    });

    it('runs bulk actions and counts what was skipped', async () => {
      await createTrainee(ctx.db, { memberId: 'USH-2026-0002', email: 'two@example.com' });
      const two = await profileId('USH-2026-0002');

      const first = await as(admin)
        .post('/api/admin/trainees/bulk', { action: 'DEACTIVATE', ids: [id, two] })
        .expect(200);
      expect(first.body).toEqual({ done: 2, skipped: 0 });
      const again = await as(admin)
        .post('/api/admin/trainees/bulk', {
          action: 'RESEND_LOGIN',
          ids: [id, '00000000-0000-4000-8000-000000000000'],
        })
        .expect(200);
      expect(again.body).toEqual({ done: 0, skipped: 2 });

      await as(admin)
        .post('/api/admin/trainees/bulk', { action: 'REACTIVATE', ids: [id] })
        .expect(200);
      ctx.mailer.sent.length = 0;
      const resend = await as(admin)
        .post('/api/admin/trainees/bulk', { action: 'RESEND_LOGIN', ids: [id] })
        .expect(200);
      expect(resend.body).toEqual({ done: 1, skipped: 0 });
      expect(ctx.mailer.sent.map((mail) => mail.to)).toEqual(['trainee@example.com']);
      await as(admin)
        .post('/api/admin/trainees/bulk', { action: 'DEACTIVATE', ids: [] })
        .expect(400);
    });
  });

  describe('badges', () => {
    it('marks a program completed on a date and can take it back', async () => {
      const created = await as(admin).post('/api/admin/trainees', manual).expect(201);
      const detail = await as(admin).get(`/api/admin/trainees/${created.body.id}`).expect(200);
      const excel = detail.body.trainee.enrolments.find(
        (enrolment: { programSlug: string }) =>
          enrolment.programSlug === 'microsoft-excel-for-business',
      );
      const url = `/api/admin/trainees/${created.body.id}/enrolments/${excel.id}/complete`;

      const done = await as(admin).post(url, { completedOn: '2026-12-01' }).expect(200);
      expect(done.body.trainee.enrolments).toContainEqual(
        expect.objectContaining({ id: excel.id, status: 'COMPLETED', completedOn: '2026-12-01' }),
      );
      expect(done.body.trainee.activity[0]).toMatchObject({
        action: 'trainee.award_badge',
        detail: 'Microsoft Excel for Business',
      });
      await as(admin).post(url, { completedOn: '2999-01-01' }).expect(400);

      const undone = await as(admin).delete(url).expect(200);
      expect(undone.body.trainee.enrolments).toContainEqual(
        expect.objectContaining({ id: excel.id, status: 'ACTIVE', completedOn: null }),
      );
      await as(admin)
        .post(
          `/api/admin/trainees/${created.body.id}/enrolments/00000000-0000-4000-8000-000000000000/complete`,
          {
            completedOn: '2026-12-01',
          },
        )
        .expect(404);
    });
  });

  describe('CSV import', () => {
    const lines = [
      'Aline Uwase,aline@example.com,0788 123 456,TRAINEE,Microsoft Excel for Business,ONSITE,',
      'Eric Intern,eric@example.com,0788 123 457,INTERN,,,ICT',
    ];

    it('previews without creating, then creates every account and emails each one', async () => {
      const preview = await importCsv(admin, lines, true).expect(200);
      expect(preview.body).toMatchObject({ dryRun: true, created: 0, fileErrors: [] });
      expect(preview.body.rows.map((row: { errors: string[] }) => row.errors)).toEqual([[], []]);
      expect((await ctx.db.query(`SELECT count(*)::int AS n FROM trainee_profiles`))[0].n).toBe(0);

      const done = await importCsv(admin, lines, false).expect(200);
      expect(done.body).toMatchObject({ dryRun: false, created: 2 });
      expect(done.body.rows.map((row: { memberId: string }) => row.memberId)).toEqual([
        `USH-${year}-TRA-MEB-000500`,
        `USH-${year}-INT-ICT-000501`,
      ]);
      expect(ctx.mailer.lastTo('eric@example.com')?.subject).toBe(
        `Your Up Skills Hub Intern ID: USH-${year}-INT-ICT-000501`,
      );
      const intern = await as(admin).get(`/api/admin/trainees?kind=INTERN`).expect(200);
      expect(intern.body.trainees[0].programs).toEqual([
        'Academic Internship & Mentorship Program',
      ]);
    });

    it('creates nothing when one row is wrong, and refuses other files', async () => {
      const res = await importCsv(
        admin,
        [...lines, 'Bad,admin@example.com,0788123456,TRAINEE,,'],
        false,
      ).expect(200);
      expect(res.body).toMatchObject({ dryRun: true, created: 0 });
      expect(res.body.rows[2].errors).toEqual([
        'An account already uses this email.',
        'Trainees need at least one program.',
      ]);
      expect((await ctx.db.query(`SELECT count(*)::int AS n FROM trainee_profiles`))[0].n).toBe(0);

      await request(server)
        .post('/api/admin/trainees/import')
        .set('Cookie', admin)
        .attach('file', Buffer.from('%PDF'), { filename: 'x.pdf', contentType: 'application/pdf' })
        .expect(400);
    });
  });
});
