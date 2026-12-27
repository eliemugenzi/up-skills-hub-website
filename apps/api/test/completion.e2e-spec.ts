import request from 'supertest';
import { type App } from 'supertest/types';
import { RatingsService } from '../src/modules/ratings/ratings.service';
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

const COVER = 'I built five responsive company sites with React and Tailwind at Up Skills Hub.';

describe('Completion and ratings (e2e, E5, T5, E6)', () => {
  let ctx: TestApp;
  let server: App;
  let admin: string;
  let employer: string;
  let other: string;
  let trainee: string;
  let second: string;
  let skillId: string;

  const login = async (path: string, body: object) =>
    cookiesFrom((await request(server).post(path).send(body).expect(200)).headers['set-cookie']);
  const loginTrainee = (memberId: string) =>
    login('/api/auth/login/trainee', { memberId, password: PASSWORD });

  const postOpenTask = async (cookie = employer) => {
    const created = await request(server)
      .post('/api/employer/tasks')
      .set('Cookie', cookie)
      .field(
        'data',
        JSON.stringify({
          title: 'Build company website',
          description: 'A responsive five-page website for our retail software business in Kigali.',
          skillIds: [skillId],
          budgetRwf: 300_000,
          deadlineKind: 'DAYS',
          deadlineDays: 14,
          deadlineDate: null,
          keepAttachments: [],
        }),
      )
      .expect(201);
    const id = created.body.task.id as string;
    const started = await request(server)
      .post(`/api/employer/tasks/${id}/payments`)
      .set('Cookie', cookie)
      .send({ method: 'MTN_MOMO', phone: '0788412905' })
      .expect(201);
    await request(server)
      .post(`/api/employer/payments/${started.body.payment.id}/simulate`)
      .set('Cookie', cookie)
      .send({ answer: 'APPROVE' })
      .expect(200);
    await request(server).post(`/api/admin/tasks/${id}/approve`).set('Cookie', admin).expect(200);
    return id;
  };
  const apply = async (taskId: string, cookie: string, price = 280_000) =>
    (
      await request(server)
        .post(`/api/trainee/jobs/${taskId}/application`)
        .set('Cookie', cookie)
        .send({ coverMessage: COVER, proposedPriceRwf: price, deliveryDays: 7 })
        .expect(201)
    ).body.application.id as string;

  beforeAll(async () => {
    ctx = await createTestApp();
    server = ctx.app.getHttpServer();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  beforeEach(async () => {
    await resetDatabase(ctx.db);
    await createUser(ctx.db, 'ADMIN', 'admin@example.com');
    admin = await loginAsAdmin(server, ctx.mailer);
    await createUser(ctx.db, 'EMPLOYER', 'boss@example.com');
    employer = await login('/api/auth/login/employer', {
      email: 'boss@example.com',
      password: PASSWORD,
    });
    await createUser(ctx.db, 'EMPLOYER', 'rival@example.com');
    other = await login('/api/auth/login/employer', {
      email: 'rival@example.com',
      password: PASSWORD,
    });
    await createTrainee(ctx.db);
    trainee = await loginTrainee('USH-2026-0001');
    await createTrainee(ctx.db, { memberId: 'USH-2026-0002', email: 'second@example.com' });
    second = await loginTrainee('USH-2026-0002');
    [{ id: skillId }] = (await ctx.db.query(
      `SELECT id FROM skills WHERE visible AND name = 'React'`,
    )) as [{ id: string }];
  });

  const hireTrainee = async () => {
    const taskId = await postOpenTask();
    const chosen = await apply(taskId, trainee);
    await apply(taskId, second);
    await request(server)
      .post(`/api/employer/applications/${chosen}/hire`)
      .set('Cookie', employer)
      .send({ agreedBudgetRwf: 290_000, deliveryDays: 10 })
      .expect(200);
    return taskId;
  };
  const PAYMENT = { delivered: true, amountRwf: 290_000, method: 'MTN_MOMO', paidOn: '2026-12-20' };
  const complete = (taskId: string, cookie = employer, payment: object = PAYMENT) =>
    request(server)
      .post(`/api/employer/tasks/${taskId}/complete`)
      .set('Cookie', cookie)
      .send(payment);
  const rate = (taskId: string, cookie: string, body: object) =>
    request(server).post(`/api/ratings/tasks/${taskId}`).set('Cookie', cookie).send(body);

  it('completes a task only for its employer, records the payment and opens rating', async () => {
    const taskId = await hireTrainee();
    await request(server).get(`/api/employer/tasks/${taskId}/completion`).expect(401);
    await request(server)
      .get(`/api/employer/tasks/${taskId}/completion`)
      .set('Cookie', trainee)
      .expect(403);
    await request(server)
      .get(`/api/employer/tasks/${taskId}/completion`)
      .set('Cookie', other)
      .expect(404);

    const before = await request(server)
      .get(`/api/employer/tasks/${taskId}/completion`)
      .set('Cookie', employer)
      .expect(200);
    expect(before.body.completion).toMatchObject({
      status: 'IN_PROGRESS',
      doneMarkedAt: null,
      canComplete: true,
      canRate: false,
      payment: null,
    });
    await rate(taskId, employer, { stars: 5 }).expect(409);

    await complete(taskId, other).expect(404);
    await complete(taskId, employer, { ...PAYMENT, delivered: false }).expect(400);
    await complete(taskId, employer, { ...PAYMENT, paidOn: '2999-01-01' }).expect(400);
    const done = await complete(taskId).expect(200);
    expect(done.body.completion).toMatchObject({
      status: 'COMPLETED',
      canComplete: false,
      canRate: true,
      payment: { amountRwf: 290_000, method: 'MTN_MOMO', paidOn: '2026-12-20', confirmedAt: null },
    });
    await complete(taskId).expect(409);
    expect(ctx.mailer.sent.some((mail) => mail.message.subject.startsWith('Task completed'))).toBe(
      true,
    );

    const thread = await request(server)
      .get(`/api/messages/threads/${taskId}`)
      .set('Cookie', trainee)
      .expect(200);
    expect(thread.body.thread.messages.map((m: { event: string }) => m.event)).toContain(
      'COMPLETED',
    );
  });

  it('lets the hired trainee confirm the payment once', async () => {
    const taskId = await hireTrainee();
    await request(server)
      .post(`/api/trainee/jobs/${taskId}/payment-received`)
      .set('Cookie', trainee)
      .expect(404);
    await complete(taskId).expect(200);
    await request(server)
      .post(`/api/trainee/jobs/${taskId}/payment-received`)
      .set('Cookie', second)
      .expect(404);
    await request(server)
      .post(`/api/trainee/jobs/${taskId}/payment-received`)
      .set('Cookie', employer)
      .expect(403);
    const first = await request(server)
      .post(`/api/trainee/jobs/${taskId}/payment-received`)
      .set('Cookie', trainee)
      .expect(200);
    const again = await request(server)
      .post(`/api/trainee/jobs/${taskId}/payment-received`)
      .set('Cookie', trainee)
      .expect(200);
    expect(again.body.confirmedAt).toBe(first.body.confirmedAt);

    const jobs = await request(server)
      .get('/api/trainee/jobs?tab=COMPLETED')
      .set('Cookie', trainee)
      .expect(200);
    expect(jobs.body.completed[0]).toMatchObject({
      taskId,
      payment: { amountRwf: 290_000, confirmedAt: first.body.confirmedAt },
      myStars: null,
      canRate: true,
    });
  });

  it('takes one rating per side with tags of that side, editable for 48 hours', async () => {
    const taskId = await hireTrainee();
    await complete(taskId).expect(200);

    await rate(taskId, second, { stars: 5 }).expect(404);
    await rate(taskId, admin, { stars: 5 }).expect(403);
    await rate(taskId, employer, { stars: 6 }).expect(400);
    await rate(taskId, employer, { stars: 5, tags: ['PAID_ON_TIME'] }).expect(400);
    await rate(taskId, employer, { stars: 5, comment: 'x'.repeat(501) }).expect(400);
    const given = await rate(taskId, employer, {
      stars: 4,
      comment: 'Clean work, delivered early.',
      tags: ['ON_TIME', 'HIGH_QUALITY'],
    }).expect(201);
    expect(given.body.rating).toMatchObject({ direction: 'EMPLOYER_TO_TRAINEE', stars: 4 });
    await rate(taskId, employer, { stars: 5 }).expect(409);

    const edited = await request(server)
      .patch(`/api/ratings/tasks/${taskId}`)
      .set('Cookie', employer)
      .send({ stars: 5, tags: ['WOULD_HIRE_AGAIN'] })
      .expect(200);
    expect(edited.body.rating).toMatchObject({
      stars: 5,
      comment: null,
      tags: ['WOULD_HIRE_AGAIN'],
    });

    await ctx.db.query(`UPDATE ratings SET created_at = now() - interval '49 hours'`);
    await request(server)
      .patch(`/api/ratings/tasks/${taskId}`)
      .set('Cookie', employer)
      .send({ stars: 1 })
      .expect(409);

    await rate(taskId, trainee, { stars: 5, tags: ['CLEAR_INSTRUCTIONS', 'PAID_ON_TIME'] }).expect(
      201,
    );
    const mine = await request(server)
      .get('/api/trainee/ratings')
      .set('Cookie', trainee)
      .expect(200);
    expect(mine.body.summary).toMatchObject({
      average: 5,
      count: 1,
      distribution: [0, 0, 0, 0, 1],
      topTags: [{ tag: 'WOULD_HIRE_AGAIN', count: 1 }],
    });
    expect(mine.body.counts).toEqual({ RECEIVED: 1, GIVEN: 1, TO_GIVE: 0 });

    const card = await request(server)
      .get(`/api/employer/tasks/${taskId}/completion`)
      .set('Cookie', employer)
      .expect(200);
    expect(card.body.completion).toMatchObject({ theyRated: true, canRate: false });
  });

  it('closes rating after 14 days and shows averages on talent and jobs', async () => {
    const taskId = await hireTrainee();
    await complete(taskId).expect(200);
    const todo = await request(server)
      .get('/api/trainee/ratings')
      .set('Cookie', trainee)
      .expect(200);
    expect(todo.body.toGive).toEqual([
      expect.objectContaining({ taskId, employerName: expect.any(String), daysLeft: 14 }),
    ]);
    await rate(taskId, employer, { stars: 4 }).expect(201);
    await rate(taskId, trainee, { stars: 3 }).expect(201);

    await ctx.db.query(`UPDATE tasks SET completed_at = now() - interval '15 days'`);
    const late = await hireTrainee();
    await complete(late).expect(200);
    await ctx.db.query(`UPDATE tasks SET completed_at = now() - interval '15 days' WHERE id = $1`, [
      late,
    ]);
    await rate(late, employer, { stars: 5 }).expect(409);

    await ctx.db.query(
      `UPDATE trainee_profiles SET show_publicly = true, slug = 'test-trainee', photo_url = 'photo.png',
              bio = 'I build websites.' WHERE member_id = 'USH-2026-0001'`,
    );
    await ctx.db.query(
      `INSERT INTO trainee_skills (trainee_profile_id, skill_id, level, sort_order)
       SELECT id, $1, 'ADVANCED', 0 FROM trainee_profiles WHERE member_id = 'USH-2026-0001'`,
      [skillId],
    );
    const profile = await request(server).get('/api/talent/test-trainee').expect(200);
    expect(profile.body.profile.rating).toEqual({ average: 4, count: 1 });
    expect(profile.body.profile.completedTasks).toHaveLength(2);
    expect(profile.body.profile.reviews).toHaveLength(1);
    const filtered = await request(server).get('/api/talent?minRating=4').expect(200);
    expect(filtered.body.talent.map((t: { slug: string }) => t.slug)).toEqual(['test-trainee']);
    expect(
      (await request(server).get('/api/talent?minRating=4.5').expect(200)).body.talent,
    ).toEqual([]);

    const open = await postOpenTask();
    const job = await request(server).get(`/api/jobs/${open}`).expect(200);
    expect(job.body.job.employer.rating).toEqual({ average: 3, count: 1 });
  });

  it('reminds each side once, three days before rating closes', async () => {
    const taskId = await hireTrainee();
    await complete(taskId).expect(200);
    await rate(taskId, trainee, { stars: 5 }).expect(201);
    await ctx.db.query(`UPDATE tasks SET completed_at = now() - interval '11 days 1 hour'`);
    ctx.mailer.sent.length = 0;
    const ratings = ctx.app.get(RatingsService);
    expect(await ratings.remind()).toBe(1);
    expect(await ratings.remind()).toBe(0);
    expect(ctx.mailer.sent.map((mail) => mail.message.subject)).toEqual([
      expect.stringContaining('days left to rate'),
    ]);
  });

  it('lists the employer’s fees and trainee payments, with CSV', async () => {
    const taskId = await hireTrainee();
    await complete(taskId).expect(200);
    await request(server).get('/api/employer/payment-history').set('Cookie', trainee).expect(403);
    const fees = await request(server)
      .get('/api/employer/payment-history')
      .set('Cookie', employer)
      .expect(200);
    expect(fees.body.totals).toMatchObject({
      feesPaidRwf: 3000,
      tasksPosted: 1,
      refunded: 0,
      paidToTraineesRwf: 290_000,
      awaitingConfirmation: 1,
    });
    expect(fees.body.fees).toEqual([expect.objectContaining({ status: 'PAID', hasReceipt: true })]);
    expect(fees.body.trainees).toEqual([
      expect.objectContaining({ taskId, traineeName: 'Test Trainee', confirmedAt: null }),
    ]);
    const none = await request(server)
      .get('/api/employer/payment-history?to=2026-12-19&tab=TRAINEES')
      .set('Cookie', employer)
      .expect(200);
    expect(none.body.trainees).toEqual([]);
    await request(server)
      .get('/api/employer/payment-history?from=2026-12-20&to=2026-12-01')
      .set('Cookie', employer)
      .expect(400);
    expect(
      (await request(server).get('/api/employer/payment-history').set('Cookie', other).expect(200))
        .body.fees,
    ).toEqual([]);

    const csv = await request(server)
      .get('/api/employer/payment-history/export?tab=TRAINEES')
      .set('Cookie', employer)
      .expect(200)
      .expect('Content-Type', /text\/csv/);
    expect(csv.text).toContain('Task,Trainee,Amount (RWF),Method,Date paid,Reference,Confirmed');
    expect(csv.text).toContain('290000,MTN MoMo,2026-12-20,,Waiting');
  });
});
