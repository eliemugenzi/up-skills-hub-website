import { kigaliToday, Role } from '@up-skills-hub/shared';
import request from 'supertest';
import { type App } from 'supertest/types';
import { hashPassword } from '../src/modules/auth/crypto';
import {
  cookiesFrom,
  createTestApp,
  createUser,
  loginAsAdmin,
  PASSWORD,
  resetDatabase,
  seedPrograms,
  type TestApp,
} from './test-app';

const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF');
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

describe('Certificate requests (e2e, T9, TR1, AD15, FR-CRT-01..17)', () => {
  let ctx: TestApp;
  let server: App;
  let admin: string;

  const as = (cookies: string) => ({
    get: (url: string) => request(server).get(url).set('Cookie', cookies),
    post: (url: string, body: object = {}) =>
      request(server).post(url).set('Cookie', cookies).send(body),
  });

  const programId = async (slug: string) =>
    (
      (await ctx.db.query(`SELECT id FROM programs WHERE slug = $1`, [slug])) as { id: string }[]
    )[0]!.id;

  /** An account from the admin, with the test password and the enrolment ids. */
  const person = async (email: string, body: object) => {
    const created = await as(admin)
      .post('/api/admin/trainees', {
        fullName: 'Aline Uwase',
        email,
        phone: '0788 555 123',
        programs: [],
        academicInternship: false,
        ...body,
      })
      .expect(201);
    const id = created.body.id as string;
    const memberId = created.body.memberId as string;
    const [enrolment] = (await ctx.db.query(
      `SELECT id FROM enrolments WHERE trainee_profile_id = $1`,
      [id],
    )) as { id: string }[];
    await ctx.db.query(
      `UPDATE users SET password_hash = $1, must_change_password = false
        WHERE id = (SELECT user_id FROM trainee_profiles WHERE id = $2)`,
      [await hashPassword(PASSWORD), id],
    );
    const cookies = cookiesFrom(
      (
        await request(server)
          .post('/api/auth/login/trainee')
          .send({ memberId, password: PASSWORD })
          .expect(200)
      ).headers['set-cookie'],
    );
    return { id, memberId, enrolmentId: enrolment!.id, cookies, email };
  };
  const trainee = (email = 'aline@example.com') =>
    person(email, { programs: [{ slug: 'web-design', mode: 'ONSITE' }] });
  const intern = (email = 'claudine@example.com') =>
    person(email, { academicInternship: true, internshipTrack: 'ICT' });

  const complete = (who: { id: string; enrolmentId: string }, on = '2026-12-01') =>
    as(admin)
      .post(`/api/admin/trainees/${who.id}/enrolments/${who.enrolmentId}/complete`, {
        completedOn: on,
      })
      .expect(200);

  /** Invites a trainer (who takes the unassigned people they teach) and signs them in. */
  const trainer = async (email: string, subjects: object[]) => {
    await as(admin)
      .post('/api/admin/trainers', { name: 'Jean Claude', email, subjects })
      .expect(201);
    await ctx.db.query(
      `UPDATE users SET password_hash = $1, must_change_password = false WHERE email = $2`,
      [await hashPassword(PASSWORD), email],
    );
    return loginAsAdmin(server, ctx.mailer, email);
  };

  const form = (enrolmentId: string, overrides: Record<string, string> = {}) => ({
    enrolmentId,
    recipientName: 'Aline Uwase',
    startDate: '2026-09-01',
    endDate: '2026-12-01',
    projectName: 'Remera Farmers Market',
    projectDescription: 'A responsive site for vendors.',
    accomplishments: 'Finished all ten modules.',
    projectLink: 'https://github.com/aline/market',
    liveLink: '',
    declaration: 'true',
    ...overrides,
  });

  /** Sends the form as multipart, like the browser, with optional documents. */
  const send = (
    method: 'post' | 'put',
    url: string,
    cookies: string,
    fields: Record<string, string>,
    files: { finalReport?: [Buffer, string]; logbook?: [Buffer, string] } = {},
  ) => {
    let req = request(server)[method](url).set('Cookie', cookies);
    for (const [key, value] of Object.entries(fields)) req = req.field(key, value);
    for (const [key, file] of Object.entries(files)) {
      if (file) req = req.attach(key, file[0], file[1]);
    }
    return req;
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

  describe('access', () => {
    const id = '00000000-0000-4000-8000-000000000000';
    const call = (method: string, url: string) =>
      (request(server) as unknown as Record<string, (u: string) => request.Test>)[method]!(url);

    it.each([
      ['get', '/api/trainee/certificate-requests'],
      ['post', '/api/trainee/certificate-requests'],
      ['get', `/api/trainee/certificate-requests/${id}`],
      ['put', `/api/trainee/certificate-requests/${id}`],
      ['post', `/api/trainee/certificate-requests/${id}/cancel`],
    ])('%s %s is for trainees only', async (method, url) => {
      await call(method, url).expect(401);
      await call(method, url).set('Cookie', admin).send({}).expect(403);
    });

    it.each([
      ['get', '/api/trainer/requests'],
      ['get', '/api/trainer/requests/count'],
      ['get', '/api/trainer/requests/reviewed'],
      ['get', `/api/trainer/requests/${id}`],
      ['post', `/api/trainer/requests/${id}/decision`],
    ])('%s %s is for trainers only', async (method, url) => {
      await call(method, url).expect(401);
      await call(method, url).set('Cookie', admin).send({}).expect(403);
    });

    it.each([
      ['get', '/api/admin/certificate-requests'],
      ['get', '/api/admin/certificate-requests/count'],
      ['get', `/api/admin/certificate-requests/${id}`],
      ['post', `/api/admin/certificate-requests/${id}/decision`],
    ])('%s %s is for admins only', async (method, url) => {
      await call(method, url).expect(401);
      const aline = await trainee();
      await call(method, url).set('Cookie', aline.cookies).send({}).expect(403);
    });
  });

  it('offers only completed programs without a certificate (decided 28 Dec 2026)', async () => {
    const aline = await trainee();
    const before = await as(aline.cookies).get('/api/trainee/certificate-requests').expect(200);
    expect(before.body).toMatchObject({ memberId: aline.memberId, kind: 'TRAINEE', options: [] });
    await send('post', '/api/trainee/certificate-requests', aline.cookies, form(aline.enrolmentId))
      .expect(409)
      .expect((res) => expect(res.body.message).toMatch(/marked this program completed/));

    await complete(aline);
    const after = await as(aline.cookies).get('/api/trainee/certificate-requests').expect(200);
    expect(after.body.options).toEqual([
      expect.objectContaining({
        enrolmentId: aline.enrolmentId,
        programLabel: 'Training Program / Web Design',
        endDate: '2026-12-01',
      }),
    ]);

    // FR-CRT-03 and FR-CRT-06.
    const tomorrow = kigaliToday(new Date(Date.now() + 2 * 86_400_000));
    await send(
      'post',
      '/api/trainee/certificate-requests',
      aline.cookies,
      form(aline.enrolmentId, { endDate: tomorrow }),
    ).expect(400);
    await send(
      'post',
      '/api/trainee/certificate-requests',
      aline.cookies,
      form(aline.enrolmentId, { declaration: 'false' }),
    ).expect(400);
  });

  it('runs submit → changes → resubmit → trainer approval → issue (FR-CRT-07..16)', async () => {
    const aline = await trainee();
    await complete(aline);
    const jc = await trainer('jc@example.com', [
      { programId: await programId('web-design'), levelCode: null, track: null },
    ]);
    ctx.mailer.sent.length = 0;

    const submitted = await send(
      'post',
      '/api/trainee/certificate-requests',
      aline.cookies,
      form(aline.enrolmentId, { recipientName: 'Aline M. Uwase' }),
    ).expect(201);
    const id = submitted.body.request.id as string;
    expect(submitted.body.request).toMatchObject({
      status: 'PENDING_REVIEW',
      programLabel: 'Training Program / Web Design',
      projectLink: 'https://github.com/aline/market',
      liveLink: null,
      nameChanged: true,
      trainer: null,
    });
    expect(ctx.mailer.lastTo(aline.email)?.subject).toBe('We received your certificate request');
    expect(ctx.mailer.lastTo('jc@example.com')?.subject).toMatch(/Certificate request to review/);

    // FR-CRT-09: one open request per program; it no longer appears as an option.
    await send(
      'post',
      '/api/trainee/certificate-requests',
      aline.cookies,
      form(aline.enrolmentId),
    ).expect(409);
    const mine = await as(aline.cookies).get('/api/trainee/certificate-requests').expect(200);
    expect(mine.body.options).toEqual([]);

    // TR1: the trainer's queue; another trainer can't open it. A private profile
    // photo's storage name never reaches staff (the page showed it as a broken URL).
    await ctx.db.query(`UPDATE trainee_profiles SET photo_url = $1 WHERE id = $2`, [
      '773d44e9-1d19-45b9-8c5b-b4607c7788d7.png',
      aline.id,
    ]);
    const queue = await as(jc).get('/api/trainer/requests').expect(200);
    expect(queue.body.requests).toEqual([
      expect.objectContaining({
        id,
        memberId: aline.memberId,
        status: 'PENDING_REVIEW',
        photoUrl: null,
      }),
    ]);
    expect((await as(jc).get('/api/trainer/requests/count').expect(200)).body.count).toBe(1);
    const other = await trainer('other@example.com', [
      { programId: await programId('frontend-development'), levelCode: null, track: null },
    ]);
    await as(other).get(`/api/trainer/requests/${id}`).expect(404);
    await as(other)
      .post(`/api/trainer/requests/${id}/decision`, { decision: 'APPROVE' })
      .expect(404);
    // Not in the admin queue while a trainer has it.
    expect(
      (await as(admin).get('/api/admin/certificate-requests').expect(200)).body.requests,
    ).toEqual([]);

    // FR-CRT-12: a note is needed to send it back.
    await as(jc)
      .post(`/api/trainer/requests/${id}/decision`, { decision: 'REQUEST_CHANGES' })
      .expect(400);
    await as(jc)
      .post(`/api/trainer/requests/${id}/decision`, {
        decision: 'REQUEST_CHANGES',
        note: 'Please add the live link to your final project.',
      })
      .expect(200);
    const returned = await as(aline.cookies)
      .get(`/api/trainee/certificate-requests/${id}`)
      .expect(200);
    expect(returned.body.request).toMatchObject({
      status: 'CHANGES_REQUESTED',
      reviewNote: {
        action: 'CHANGES_REQUESTED',
        by: 'Jean Claude',
        note: 'Please add the live link to your final project.',
      },
    });
    expect(ctx.mailer.lastTo(aline.email)?.subject).toBe(
      'Changes needed on your certificate request',
    );

    // FR-CRT-10: updating sends it back to Pending Review, and to the trainer.
    await send(
      'put',
      `/api/trainee/certificate-requests/${id}`,
      aline.cookies,
      form(aline.enrolmentId, {
        recipientName: 'Aline M. Uwase',
        liveLink: 'https://market.example.rw',
      }),
    )
      .expect(200)
      .expect((res) =>
        expect(res.body.request).toMatchObject({
          status: 'PENDING_REVIEW',
          liveLink: 'https://market.example.rw',
          reviewNote: null,
        }),
      );
    expect(ctx.mailer.lastTo('jc@example.com')?.subject).toMatch(/Updated certificate request/);

    // The trainer approves with a note only staff see.
    await as(jc)
      .post(`/api/trainer/requests/${id}/decision`, {
        decision: 'APPROVE',
        note: 'Passed every assessment.',
      })
      .expect(200);
    await as(jc).post(`/api/trainer/requests/${id}/decision`, { decision: 'APPROVE' }).expect(409);
    const holderView = await as(aline.cookies)
      .get(`/api/trainee/certificate-requests/${id}`)
      .expect(200);
    expect(holderView.body.request.status).toBe('PENDING_APPROVAL');
    expect(JSON.stringify(holderView.body)).not.toContain('Passed every assessment');
    expect(ctx.mailer.lastTo('admin@example.com')?.subject).toMatch(/Certificate ready to issue/);

    // FR-CRT-13: the admin queue shows who approved it, and the note.
    const adminQueue = await as(admin).get('/api/admin/certificate-requests').expect(200);
    expect(adminQueue.body.requests).toEqual([
      expect.objectContaining({
        id,
        status: 'PENDING_APPROVAL',
        trainer: expect.objectContaining({ name: 'Jean Claude' }),
      }),
    ]);
    const adminView = await as(admin).get(`/api/admin/certificate-requests/${id}`).expect(200);
    expect(adminView.body.request.history).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          action: 'TRAINER_APPROVED',
          note: 'Passed every assessment.',
          internal: true,
        }),
      ]),
    );

    // FR-CRT-14: issue with a corrected name; the correction is logged.
    const issued = await as(admin)
      .post(`/api/admin/certificate-requests/${id}/decision`, {
        decision: 'ISSUE',
        recipientName: 'Aline Uwase',
        issueDate: '2026-12-10',
      })
      .expect(200);
    expect(issued.body.request).toMatchObject({
      status: 'ISSUED',
      recipientName: 'Aline Uwase',
      certificateId: expect.any(String),
    });
    const [certificate] = (await ctx.db.query(
      `SELECT number, recipient_name AS "recipientName", issue_date::text AS "issueDate"
         FROM certificates WHERE id = $1`,
      [issued.body.request.certificateId],
    )) as { number: string; recipientName: string; issueDate: string }[];
    expect(certificate).toEqual({
      number: aline.memberId,
      recipientName: 'Aline Uwase',
      issueDate: '2026-12-10',
    });
    const [event] = (await ctx.db.query(
      `SELECT changes FROM certificate_request_events WHERE request_id = $1 AND action = 'ISSUED'`,
      [id],
    )) as { changes: object }[];
    expect(event!.changes).toEqual({
      recipientName: { from: 'Aline M. Uwase', to: 'Aline Uwase' },
    });
    expect(ctx.mailer.lastTo(aline.email)?.subject).toBe('Your Up Skills Hub certificate is ready');

    // Reviewed list (FR-CRT-46) and nothing left to request.
    const reviewed = await as(jc).get('/api/trainer/requests/reviewed').expect(200);
    expect(reviewed.body.requests).toEqual([
      expect.objectContaining({
        id,
        status: 'ISSUED',
        decision: expect.objectContaining({ action: 'TRAINER_APPROVED' }),
      }),
    ]);
    const done = await as(aline.cookies).get('/api/trainee/certificate-requests').expect(200);
    expect(done.body.options).toEqual([]);
    await as(admin)
      .post(`/api/admin/certificate-requests/${id}/decision`, { decision: 'ISSUE' })
      .expect(409);
  });

  it('sends requests without a trainer to the admin, who can reject (FR-CRT-15)', async () => {
    const aline = await trainee();
    await complete(aline);
    const submitted = await send(
      'post',
      '/api/trainee/certificate-requests',
      aline.cookies,
      form(aline.enrolmentId),
    ).expect(201);
    const id = submitted.body.request.id as string;
    expect(ctx.mailer.lastTo('admin@example.com')?.subject).toMatch(
      /Certificate request to review/,
    );
    expect(
      (await as(admin).get('/api/admin/certificate-requests/count').expect(200)).body.count,
    ).toBe(1);

    await as(admin)
      .post(`/api/admin/certificate-requests/${id}/decision`, { decision: 'REJECT' })
      .expect(400);
    await as(admin)
      .post(`/api/admin/certificate-requests/${id}/decision`, {
        decision: 'REJECT',
        note: 'The final project was not submitted.',
      })
      .expect(200);
    const view = await as(aline.cookies).get(`/api/trainee/certificate-requests/${id}`).expect(200);
    expect(view.body.request).toMatchObject({
      status: 'REJECTED',
      reviewNote: { action: 'REJECTED', note: 'The final project was not submitted.' },
    });
    // Rejected: a new request is possible.
    await send(
      'post',
      '/api/trainee/certificate-requests',
      aline.cookies,
      form(aline.enrolmentId),
    ).expect(201);
  });

  it('lets the person edit while pending and cancel before issue (FR-CRT-08)', async () => {
    const aline = await trainee();
    await complete(aline);
    const submitted = await send(
      'post',
      '/api/trainee/certificate-requests',
      aline.cookies,
      form(aline.enrolmentId),
    ).expect(201);
    const id = submitted.body.request.id as string;
    await send(
      'put',
      `/api/trainee/certificate-requests/${id}`,
      aline.cookies,
      form(aline.enrolmentId, { projectName: 'Market website' }),
    )
      .expect(200)
      .expect((res) =>
        expect(res.body.request).toMatchObject({
          status: 'PENDING_REVIEW',
          projectName: 'Market website',
        }),
      );

    // Someone else's request is not found.
    const eric = await trainee('eric@example.com');
    await as(eric.cookies).get(`/api/trainee/certificate-requests/${id}`).expect(404);
    await as(eric.cookies).post(`/api/trainee/certificate-requests/${id}/cancel`).expect(404);

    await as(aline.cookies)
      .post(`/api/trainee/certificate-requests/${id}/cancel`)
      .expect(200)
      .expect((res) => expect(res.body.request.status).toBe('CANCELLED'));
    await as(aline.cookies).post(`/api/trainee/certificate-requests/${id}/cancel`).expect(409);
    await send(
      'put',
      `/api/trainee/certificate-requests/${id}`,
      aline.cookies,
      form(aline.enrolmentId),
    ).expect(409);
  });

  it('needs an intern’s final report and logbook, shown only to the right people (FR-CRT-05, NFR-CRT-03)', async () => {
    const claudine = await intern();
    await complete(claudine);
    const fields = form(claudine.enrolmentId, { recipientName: 'Aline Uwase' });
    const url = '/api/trainee/certificate-requests';

    await send('post', url, claudine.cookies, fields, { finalReport: [PDF, 'report.pdf'] })
      .expect(400)
      .expect((res) => expect(res.body.details[0].path).toEqual(['logbook']));
    await send('post', url, claudine.cookies, fields, {
      finalReport: [PDF, 'report.pdf'],
      logbook: [PNG, 'logbook.png'],
    }).expect(400);
    const sent = await send('post', url, claudine.cookies, fields, {
      finalReport: [PDF, 'report.pdf'],
      logbook: [PDF, 'logbook.pdf'],
    }).expect(201);
    const documents = sent.body.request.documents as { kind: string; url: string }[];
    expect(documents.map((doc) => doc.kind)).toEqual(['FINAL_REPORT', 'LOGBOOK']);

    const report = documents[0]!.url;
    await as(claudine.cookies).get(report).expect(200).expect('Content-Type', 'application/pdf');
    await as(admin).get(report).expect(200);
    const aline = await trainee();
    await as(aline.cookies).get(report).expect(404);
    const ict = await trainer('ict@example.com', [
      { programId: null, levelCode: null, track: 'ICT' },
    ]);
    await as(ict).get(report).expect(200);
    const other = await trainer('other@example.com', [
      { programId: await programId('web-design'), levelCode: null, track: null },
    ]);
    await as(other).get(report).expect(404);

    // Editing keeps documents that weren't sent again.
    const id = sent.body.request.id as string;
    await send('put', `/api/trainee/certificate-requests/${id}`, claudine.cookies, fields)
      .expect(200)
      .expect((res) => expect(res.body.request.documents).toHaveLength(2));
  });
});
