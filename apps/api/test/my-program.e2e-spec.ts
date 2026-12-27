import { Role } from '@up-skills-hub/shared';
import request from 'supertest';
import { type App } from 'supertest/types';
import { Enrolment } from '../src/modules/trainees/enrolment.entity';
import { TraineeProfile } from '../src/modules/trainees/trainee-profile.entity';
import { kigaliToday } from '../src/modules/trainees/my-program.service';
import { monthStart } from '../src/modules/trainees/fee-months';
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

describe('My program (e2e, T7, FR-TRN-01)', () => {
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

  /** A trainee enrolled in a program (by slug), started on the 1st of last month. */
  const enrolled = async (memberId: string, email: string, slug: string) => {
    const user = await createTrainee(ctx.db, { memberId, email });
    const profile = await ctx.db.getRepository(TraineeProfile).findOneByOrFail({ userId: user.id });
    const [program] = (await ctx.db.query(`SELECT id FROM programs WHERE slug = $1`, [slug])) as {
      id: string;
    }[];
    const enrolment = await ctx.db.getRepository(Enrolment).save(
      ctx.db.getRepository(Enrolment).create({
        traineeProfileId: profile.id,
        programId: program!.id,
        mode: 'ONSITE',
        startedOn: monthStart(kigaliToday(), -1),
      }),
    );
    return { profileId: profile.id, enrolmentId: enrolment.id, programId: program!.id };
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
    const t = await enrolled('USH-2026-0001', 'aline@example.com', 'frontend-development');
    const trainee = await login('USH-2026-0001');
    await request(server).get('/api/trainee/program').expect(401);
    await request(server).get('/api/trainee/program').set('Cookie', admin).expect(403);
    const base = `/api/admin/trainees/${t.profileId}/enrolments/${t.enrolmentId}`;
    for (const [method, url] of [
      ['get', `${base}/progress`],
      ['put', `${base}/progress`],
      ['post', `${base}/fee-payments`],
      ['get', `/api/admin/programs/${t.programId}/announcements`],
      ['post', `/api/admin/programs/${t.programId}/announcements`],
    ] as const) {
      await request(server)[method](url).expect(401);
      await request(server)[method](url).set('Cookie', trainee).expect(403);
    }
  });

  it('shows nothing without a training program', async () => {
    await createTrainee(ctx.db);
    const trainee = await login('USH-2026-0001');
    const res = await request(server)
      .get('/api/trainee/program')
      .set('Cookie', trainee)
      .expect(200);
    expect(res.body).toEqual({ enrolments: [], program: null });
  });

  it('staff set the schedule and topics; the trainee sees them', async () => {
    const t = await enrolled('USH-2026-0001', 'aline@example.com', 'frontend-development');
    const base = `/api/admin/trainees/${t.profileId}/enrolments/${t.enrolmentId}`;
    const before = await request(server).get(`${base}/progress`).set('Cookie', admin).expect(200);
    const topics: string[] = before.body.progress.topics;
    expect(topics.length).toBeGreaterThan(3);

    // Validation: unknown topic, current also covered, future start.
    const valid = {
      startedOn: monthStart(kigaliToday(), -1),
      schedule: 'Tue & Thu 09:00–12:00',
      topicsCovered: topics.slice(0, 2),
      currentTopic: topics[2],
    };
    await request(server)
      .put(`${base}/progress`)
      .set('Cookie', admin)
      .send({ ...valid, topicsCovered: ['Knitting'] })
      .expect(400);
    await request(server)
      .put(`${base}/progress`)
      .set('Cookie', admin)
      .send({ ...valid, currentTopic: topics[0] })
      .expect(400);
    await request(server)
      .put(`${base}/progress`)
      .set('Cookie', admin)
      .send({ ...valid, startedOn: '2999-01-01' })
      .expect(400);
    const saved = await request(server)
      .put(`${base}/progress`)
      .set('Cookie', admin)
      .send(valid)
      .expect(200);
    expect(saved.body.progress).toMatchObject({
      schedule: valid.schedule,
      topicsCovered: valid.topicsCovered,
      currentTopic: valid.currentTopic,
    });

    const trainee = await login('USH-2026-0001');
    const res = await request(server)
      .get('/api/trainee/program')
      .set('Cookie', trainee)
      .expect(200);
    expect(res.body.enrolments).toEqual([
      { enrolmentId: t.enrolmentId, name: 'Frontend Development' },
    ]);
    const program = res.body.program;
    expect(program).toMatchObject({
      schedule: valid.schedule,
      mode: 'ONSITE',
      status: 'ACTIVE',
      durationMonths: 3,
      currentMonth: 2,
    });
    expect(program.location).toEqual(expect.any(String));
    expect(program.topics.slice(0, 4).map((topic: { state: string }) => topic.state)).toEqual([
      'COVERED',
      'COVERED',
      'CURRENT',
      'UPCOMING',
    ]);

    const audit = (await ctx.db.query(
      `SELECT action FROM audit_logs WHERE action = 'trainee.program_progress'`,
    )) as unknown[];
    expect(audit).toHaveLength(1);
  });

  it('staff record monthly fees; months show paid, overdue and due by the due day', async () => {
    const t = await enrolled('USH-2026-0001', 'aline@example.com', 'frontend-development');
    const base = `/api/admin/trainees/${t.profileId}/enrolments/${t.enrolmentId}`;
    const lastMonth = monthStart(kigaliToday(), -1);
    const payment = {
      month: lastMonth,
      amountRwf: 70_000,
      method: 'MTN_MOMO',
      reference: 'MP260101',
      paidOn: lastMonth,
    };
    await request(server)
      .post(`${base}/fee-payments`)
      .set('Cookie', admin)
      .send({ ...payment, reference: '' })
      .expect(400);
    await request(server)
      .post(`${base}/fee-payments`)
      .set('Cookie', admin)
      .send({ ...payment, month: '2026-11-15' })
      .expect(400);
    const recorded = await request(server)
      .post(`${base}/fee-payments`)
      .set('Cookie', admin)
      .send(payment)
      .expect(201);
    await request(server)
      .post(`${base}/fee-payments`)
      .set('Cookie', admin)
      .send(payment)
      .expect(409);
    const months = recorded.body.progress.fees.months;
    expect(months).toHaveLength(3);
    expect(months[0]).toMatchObject({ month: lastMonth, status: 'PAID' });
    // Past the 5th this month is overdue and next month due; before it, this month is due.
    const pastDueDay = Number(kigaliToday().slice(8)) > 5;
    expect(months.slice(1).map((m: { status: string }) => m.status)).toEqual(
      pastDueDay ? ['OVERDUE', 'DUE'] : ['DUE', 'UPCOMING'],
    );

    // The due day is an admin setting.
    await request(server)
      .put('/api/admin/settings/fees')
      .set('Cookie', admin)
      .send({ feePercent: 1, minimumFeeRwf: 500, minimumBudgetRwf: 10_000, trainingFeeDueDay: 28 })
      .expect(200);
    const trainee = await login('USH-2026-0001');
    const res = await request(server)
      .get('/api/trainee/program')
      .set('Cookie', trainee)
      .expect(200);
    expect(res.body.program.fees.amountRwf).toBe(70_000);
    expect(res.body.program.fees.months[1].dueOn).toBe(
      `${monthStart(kigaliToday()).slice(0, 8)}28`,
    );

    const paymentId = months[0].payment.id;
    const removed = await request(server)
      .delete(`${base}/fee-payments/${paymentId}`)
      .set('Cookie', admin)
      .expect(200);
    expect(removed.body.progress.fees.months[0].payment).toBeNull();
    const audit = (await ctx.db.query(
      `SELECT action FROM audit_logs WHERE action LIKE 'trainee.fee_%' ORDER BY created_at`,
    )) as { action: string }[];
    expect(audit.map((row) => row.action)).toEqual(['trainee.fee_record', 'trainee.fee_delete']);
  });

  it('announcements reach active trainees of that program only', async () => {
    const t = await enrolled('USH-2026-0001', 'aline@example.com', 'frontend-development');
    await enrolled('USH-2026-0002', 'eric@example.com', 'backend-development');
    const url = `/api/admin/programs/${t.programId}/announcements`;
    await request(server)
      .post(url)
      .set('Cookie', admin)
      .send({ title: 'Hi', body: 'short' })
      .expect(400);
    const created = await request(server)
      .post(url)
      .set('Cookie', admin)
      .send({ title: 'Remera lab open', body: 'The lab is open every afternoon for practice.' })
      .expect(201);
    const listed = await request(server).get(url).set('Cookie', admin).expect(200);
    expect(listed.body.announcements).toHaveLength(1);

    const aline = await login('USH-2026-0001');
    const eric = await login('USH-2026-0002');
    const mine = await request(server).get('/api/trainee/program').set('Cookie', aline).expect(200);
    expect(mine.body.program.announcements).toEqual([
      expect.objectContaining({ title: 'Remera lab open' }),
    ]);
    const other = await request(server).get('/api/trainee/program').set('Cookie', eric).expect(200);
    expect(other.body.program.announcements).toEqual([]);
    // Another trainee's enrolment is not found.
    await request(server)
      .get(`/api/trainee/program?enrolment=${t.enrolmentId}`)
      .set('Cookie', eric)
      .expect(404);

    // A completed program shows every topic covered and no announcements.
    await request(server)
      .post(`/api/admin/trainees/${t.profileId}/enrolments/${t.enrolmentId}/complete`)
      .set('Cookie', admin)
      .send({ completedOn: kigaliToday() })
      .expect(200);
    const done = await request(server).get('/api/trainee/program').set('Cookie', aline).expect(200);
    expect(done.body.program).toMatchObject({ status: 'COMPLETED', announcements: [] });
    expect(done.body.program.currentMonth).toBe(3);
    expect(
      done.body.program.topics.every((topic: { state: string }) => topic.state === 'COVERED'),
    ).toBe(true);

    await request(server)
      .delete(`${url}/${created.body.announcement.id}`)
      .set('Cookie', admin)
      .expect(204);
    expect((await request(server).get(url).set('Cookie', admin)).body.announcements).toEqual([]);
  });
});
