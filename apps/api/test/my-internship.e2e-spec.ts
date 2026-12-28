import { DeliverableStatus, Role } from '@up-skills-hub/shared';
import request from 'supertest';
import { type App } from 'supertest/types';
import { Enrolment } from '../src/modules/trainees/enrolment.entity';
import { TraineeProfile } from '../src/modules/trainees/trainee-profile.entity';
import { kigaliToday } from '../src/modules/trainees/my-program.service';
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

const PDF = Buffer.from('%PDF-1.4\n%test\n');

describe('My internship (e2e, I2, FR-INT-01)', () => {
  let ctx: TestApp;
  let server: App;
  let admin: string;

  const login = async (memberId: string) =>
    cookiesFrom(
      (
        await request(server)
          .post('/api/auth/login/trainee')
          .send({ memberId, password: PASSWORD })
          .expect(200)
      ).headers['set-cookie'],
    );

  const intern = async (memberId = 'USH-INT-2026-0001', email = 'claudine@example.com') => {
    const user = await createTrainee(ctx.db, { memberId, email });
    const profile = await ctx.db.getRepository(TraineeProfile).findOneByOrFail({ userId: user.id });
    const [program] = (await ctx.db.query(
      `SELECT id FROM programs WHERE kind = 'INTERNSHIP' LIMIT 1`,
    )) as { id: string }[];
    const enrolment = await ctx.db.getRepository(Enrolment).save(
      ctx.db.getRepository(Enrolment).create({
        traineeProfileId: profile.id,
        programId: program!.id,
        stage: 2,
        startedOn: kigaliToday(),
      }),
    );
    return {
      profileId: profile.id,
      enrolmentId: enrolment.id,
      base: `/api/admin/trainees/${profile.id}/enrolments/${enrolment.id}/internship`,
    };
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

  it('needs the right role for every endpoint', async () => {
    const i = await intern();
    const cookie = await login('USH-INT-2026-0001');
    await request(server).get('/api/trainee/internship').expect(401);
    await request(server).get('/api/trainee/internship').set('Cookie', admin).expect(403);
    for (const [method, url] of [
      ['get', i.base],
      ['put', i.base],
      ['post', `${i.base}/deliverables`],
      ['post', `${i.base}/fee`],
    ] as const) {
      await request(server)[method](url).expect(401);
      await request(server)[method](url).set('Cookie', cookie).expect(403);
    }
  });

  it('returns null for someone without an internship', async () => {
    await createTrainee(ctx.db);
    const cookie = await login('USH-2026-0001');
    const res = await request(server)
      .get('/api/trainee/internship')
      .set('Cookie', cookie)
      .expect(200);
    expect(res.body.internship).toBeNull();
  });

  it('runs the deliverable loop: staff set it up, the intern submits, staff review', async () => {
    const i = await intern();
    // SRD 5.2: the mentor is the trainer assigned to the intern's internship.
    const mentor = await createUser(ctx.db, Role.TRAINER, 'samuel@example.com');
    await ctx.db.query(`UPDATE users SET name = 'Samuel N.' WHERE id = $1`, [mentor.id]);
    await ctx.db.query(
      `INSERT INTO trainer_assignments (enrolment_id, trainer_id) VALUES ($1, $2)`,
      [i.enrolmentId, mentor.id],
    );
    const levels = (await request(server).get(i.base).set('Cookie', admin).expect(200)).body
      .internship.levels as { id: string; mentorshipFee: number }[];
    expect(levels.length).toBeGreaterThan(0);

    await request(server)
      .put(i.base)
      .set('Cookie', admin)
      .send({
        levelId: levels[0]!.id,
        durationMonths: 3,
        agreementSignedOn: kigaliToday(),
        nextMeeting: 'Wed 30 Dec, 10:00',
        projectTitle: 'Digital records',
        projectDescription: 'A ledger for a cooperative.',
      })
      .expect(200);
    const added = await request(server)
      .post(`${i.base}/deliverables`)
      .set('Cookie', admin)
      .send({ title: 'Workflow audit', dueOn: null })
      .expect(201);
    const deliverableId = added.body.internship.deliverables[0].id as string;

    const cookie = await login('USH-INT-2026-0001');
    const mine = (
      await request(server).get('/api/trainee/internship').set('Cookie', cookie).expect(200)
    ).body.internship;
    expect(mine).toMatchObject({
      stage: 2,
      durationMonths: 3,
      project: { title: 'Digital records' },
      mentor: { name: 'Samuel N.', email: 'samuel@example.com', nextMeeting: 'Wed 30 Dec, 10:00' },
      documents: { agreementSignedOn: kigaliToday() },
      fees: { mentorshipFee: { amountRwf: levels[0]!.mentorshipFee, paidOn: null } },
    });

    // Bytes decide the type, not the name.
    await request(server)
      .post(`/api/trainee/internship/deliverables/${deliverableId}/submission`)
      .set('Cookie', cookie)
      .attach('file', Buffer.from('not really a pdf'), {
        filename: 'x.pdf',
        contentType: 'application/pdf',
      })
      .expect(400);
    const submitted = await request(server)
      .post(`/api/trainee/internship/deliverables/${deliverableId}/submission`)
      .set('Cookie', cookie)
      .field('note', 'First draft')
      .attach('file', PDF, { filename: 'audit.pdf', contentType: 'application/pdf' })
      .expect(201);
    expect(submitted.body.deliverable).toMatchObject({
      status: DeliverableStatus.SUBMITTED,
      submission: { fileName: 'audit.pdf', note: 'First draft' },
    });
    expect(
      ctx.mailer.sent.some(
        (m) => m.to === 'admin@example.com' && /Deliverable submitted/.test(m.message.subject),
      ),
    ).toBe(true);

    // The file: the intern and staff, nobody else.
    const fileUrl = `/api/internship/deliverables/${deliverableId}/file`;
    await request(server).get(fileUrl).set('Cookie', cookie).expect(200);
    await request(server).get(fileUrl).set('Cookie', admin).expect(200);
    await createTrainee(ctx.db, { memberId: 'USH-2026-0002', email: 'other@example.com' });
    const other = await login('USH-2026-0002');
    await request(server).get(fileUrl).set('Cookie', other).expect(404);
    await request(server)
      .post(`/api/trainee/internship/deliverables/${deliverableId}/submission`)
      .set('Cookie', other)
      .attach('file', PDF, { filename: 'x.pdf', contentType: 'application/pdf' })
      .expect(404);

    // Changes need a comment; then the intern resubmits and staff approve.
    await request(server)
      .post(`${i.base}/deliverables/${deliverableId}/review`)
      .set('Cookie', admin)
      .send({ decision: 'CHANGES_REQUESTED', comment: null })
      .expect(400);
    await request(server)
      .post(`${i.base}/deliverables/${deliverableId}/review`)
      .set('Cookie', admin)
      .send({ decision: 'CHANGES_REQUESTED', comment: 'Add the payout sheet.' })
      .expect(200);
    expect(
      ctx.mailer.sent.some(
        (m) => m.to === 'claudine@example.com' && /Changes requested/.test(m.message.subject),
      ),
    ).toBe(true);
    await request(server)
      .post(`/api/trainee/internship/deliverables/${deliverableId}/submission`)
      .set('Cookie', cookie)
      .attach('file', PDF, { filename: 'audit-v2.pdf', contentType: 'application/pdf' })
      .expect(201);
    const approved = await request(server)
      .post(`${i.base}/deliverables/${deliverableId}/review`)
      .set('Cookie', admin)
      .send({ decision: 'APPROVED', comment: null })
      .expect(200);
    expect(approved.body.internship.deliverables[0].status).toBe(DeliverableStatus.APPROVED);

    // Approved work can't be resubmitted, and submitted work can't be removed.
    await request(server)
      .post(`/api/trainee/internship/deliverables/${deliverableId}/submission`)
      .set('Cookie', cookie)
      .attach('file', PDF, { filename: 'v3.pdf', contentType: 'application/pdf' })
      .expect(409);
    await request(server)
      .delete(`${i.base}/deliverables/${deliverableId}`)
      .set('Cookie', admin)
      .expect(409);

    const audit = (await ctx.db.query(
      `SELECT action FROM audit_logs WHERE action LIKE 'internship.%' ORDER BY created_at`,
    )) as { action: string }[];
    expect(audit.map((row) => row.action)).toEqual(
      expect.arrayContaining([
        'internship.update',
        'internship.add_deliverable',
        'internship.submit',
        'internship.review',
      ]),
    );
  });

  it('records the mentorship fee once and shows it as paid', async () => {
    const i = await intern();
    const levels = (await request(server).get(i.base).set('Cookie', admin).expect(200)).body
      .internship.levels as { id: string }[];
    await request(server)
      .put(i.base)
      .set('Cookie', admin)
      .send({
        levelId: levels[1]!.id,
        durationMonths: null,
        agreementSignedOn: null,
        nextMeeting: null,
        projectTitle: null,
        projectDescription: null,
      })
      .expect(200);
    const fee = { amountRwf: 35000, method: 'MTN_MOMO', reference: 'MP123', paidOn: kigaliToday() };
    const res = await request(server)
      .post(`${i.base}/fee`)
      .set('Cookie', admin)
      .send(fee)
      .expect(201);
    expect(res.body.internship.mentorshipFee.payment).toMatchObject({ amountRwf: 35000 });
    await request(server).post(`${i.base}/fee`).set('Cookie', admin).send(fee).expect(409);

    const cookie = await login('USH-INT-2026-0001');
    const mine = (
      await request(server).get('/api/trainee/internship').set('Cookie', cookie).expect(200)
    ).body.internship;
    expect(mine.fees.mentorshipFee.paidOn).toBe(kigaliToday());

    await request(server)
      .delete(`${i.base}/fee/${res.body.internship.mentorshipFee.payment.id}`)
      .set('Cookie', admin)
      .expect(200);
  });

  it('refuses a training enrolment on the internship routes', async () => {
    const user = await createTrainee(ctx.db);
    const profile = await ctx.db.getRepository(TraineeProfile).findOneByOrFail({ userId: user.id });
    const [program] = (await ctx.db.query(
      `SELECT id FROM programs WHERE kind = 'TRAINING' LIMIT 1`,
    )) as { id: string }[];
    const enrolment = await ctx.db.getRepository(Enrolment).save(
      ctx.db.getRepository(Enrolment).create({
        traineeProfileId: profile.id,
        programId: program!.id,
        mode: 'ONSITE',
        startedOn: kigaliToday(),
      }),
    );
    await request(server)
      .get(`/api/admin/trainees/${profile.id}/enrolments/${enrolment.id}/internship`)
      .set('Cookie', admin)
      .expect(404);
  });
});
