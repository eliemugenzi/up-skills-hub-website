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

const COVER = 'I built five responsive company sites with React and Tailwind at Up Skills Hub.';

describe('Disputes, reviews and reports (e2e, AD14, AD8)', () => {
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

  const REASON = {
    reason: 'WORK_NOT_DELIVERED',
    description: 'The site was due a week ago and nothing has been delivered yet.',
  };
  const openDispute = (taskId: string, cookie = employer, body: object = REASON) =>
    request(server).post(`/api/tasks/${taskId}/dispute`).set('Cookie', cookie).send(body);
  const disputeIdOf = async (taskId: string) =>
    (
      (await ctx.db.query(`SELECT id FROM disputes WHERE task_id = $1`, [taskId])) as [
        { id: string },
      ]
    )[0].id;

  it('lets either side open one dispute on a task in progress (FR-HIR-07)', async () => {
    const taskId = await hireTrainee();
    await openDispute(taskId, second).expect(404);
    await openDispute(taskId, other).expect(404);
    await openDispute(taskId, admin).expect(403);
    await openDispute(taskId, employer, { reason: 'OTHER', description: 'short' }).expect(400);

    const opened = await openDispute(taskId, trainee).expect(201);
    expect(opened.body.dispute).toMatchObject({
      status: 'OPEN',
      openedByMe: true,
      reference: expect.stringMatching(/^DSP-\d{4}-\d{3}$/),
    });
    await openDispute(taskId, employer).expect(409);

    const [task] = (await ctx.db.query(`SELECT status FROM tasks WHERE id = $1`, [taskId])) as [
      { status: string },
    ];
    expect(task.status).toBe('DISPUTED');
    // The thread shows who opened it, and completing pauses.
    const thread = await request(server)
      .get(`/api/messages/threads/${taskId}`)
      .set('Cookie', employer)
      .expect(200);
    expect(thread.body.thread).toMatchObject({ canSend: true, canDispute: false });
    expect(thread.body.thread.dispute).toMatchObject({ status: 'OPEN', openedByMe: false });
    expect(thread.body.thread.messages.at(-1)).toMatchObject({
      event: 'DISPUTE_OPENED',
      fromMe: false,
    });
    await complete(taskId).expect(409);
    expect(ctx.mailer.sent.some((mail) => mail.message.subject.startsWith('Dispute opened'))).toBe(
      true,
    );
  });

  it('refuses a dispute more than 14 days after completion', async () => {
    const taskId = await hireTrainee();
    await complete(taskId).expect(200);
    await ctx.db.query(`UPDATE tasks SET completed_at = now() - interval '15 days' WHERE id = $1`, [
      taskId,
    ]);
    await openDispute(taskId).expect(409);
  });

  it('lets admins list, read and resolve disputes; withdrawn returns the task', async () => {
    const taskId = await hireTrainee();
    await openDispute(taskId).expect(201);
    const id = await disputeIdOf(taskId);

    await request(server).get('/api/admin/disputes').set('Cookie', employer).expect(403);
    const list = await request(server).get('/api/admin/disputes').set('Cookie', admin).expect(200);
    expect(list.body.counts).toEqual({ ALL: 1, OPEN: 1, RESOLVED: 0 });
    expect(list.body.disputes[0]).toMatchObject({
      openedBy: { role: 'EMPLOYER' },
      against: { role: 'TRAINEE' },
      reason: 'WORK_NOT_DELIVERED',
    });
    const count = await request(server)
      .get('/api/admin/disputes/open-count')
      .set('Cookie', admin)
      .expect(200);
    expect(count.body.open).toBe(1);

    const detail = await request(server)
      .get(`/api/admin/disputes/${id}`)
      .set('Cookie', admin)
      .expect(200);
    expect(detail.body.dispute).toMatchObject({ taskStatus: 'DISPUTED', agreedBudgetRwf: 290_000 });
    expect(detail.body.dispute.contacts.trainee.email).toBeTruthy();
    expect(detail.body.dispute.transcript.map((line: { event: string }) => line.event)).toContain(
      'DISPUTE_OPENED',
    );

    await request(server)
      .post(`/api/admin/disputes/${id}/resolve`)
      .set('Cookie', admin)
      .send({ outcome: 'WITHDRAWN', note: 'short' })
      .expect(400);
    const resolved = await request(server)
      .post(`/api/admin/disputes/${id}/resolve`)
      .set('Cookie', admin)
      .send({ outcome: 'WITHDRAWN', note: 'Both agreed to extend the deadline by a week.' })
      .expect(200);
    expect(resolved.body.dispute).toMatchObject({
      status: 'RESOLVED',
      outcome: 'WITHDRAWN',
      taskStatus: 'IN_PROGRESS',
    });
    await request(server)
      .post(`/api/admin/disputes/${id}/resolve`)
      .set('Cookie', admin)
      .send({ outcome: 'SHARED', note: 'Trying to resolve this a second time.' })
      .expect(409);

    const thread = await request(server)
      .get(`/api/messages/threads/${taskId}`)
      .set('Cookie', trainee)
      .expect(200);
    expect(thread.body.thread.messages.at(-1)).toMatchObject({
      event: 'DISPUTE_RESOLVED',
      body: 'Both agreed to extend the deadline by a week.',
    });
    const subjects = ctx.mailer.sent
      .filter((mail) => mail.message.subject.startsWith('Dispute resolved'))
      .map((mail) => mail.to);
    expect(subjects).toHaveLength(2);
    const [audit] = (await ctx.db.query(
      `SELECT count(*)::int AS n FROM audit_logs WHERE action = 'dispute.resolve'`,
    )) as [{ n: number }];
    expect(audit.n).toBe(1);
    // Back in progress, the employer can complete it now.
    await complete(taskId).expect(200);
  });

  it('closes a task as completed and can hide its ratings', async () => {
    const taskId = await hireTrainee();
    await complete(taskId).expect(200);
    await request(server)
      .post(`/api/ratings/tasks/${taskId}`)
      .set('Cookie', trainee)
      .send({ stars: 1, comment: 'Rude messages all the way through.', tags: [] })
      .expect(201);
    await openDispute(taskId, employer, { ...REASON, reason: 'QUALITY' }).expect(201);
    // Ratings pause while it is open.
    await request(server)
      .post(`/api/ratings/tasks/${taskId}`)
      .set('Cookie', employer)
      .send({ stars: 2, tags: [] })
      .expect(409);
    const id = await disputeIdOf(taskId);
    await request(server)
      .post(`/api/admin/disputes/${id}/resolve`)
      .set('Cookie', admin)
      .send({ outcome: 'EMPLOYER', note: 'The work matched the brief.', hideRatings: true })
      .expect(200);
    const [row] = (await ctx.db.query(
      `SELECT t.status, r.hidden, r.hidden_reason, r.stars FROM tasks t
       JOIN ratings r ON r.task_id = t.id WHERE t.id = $1`,
      [taskId],
    )) as [{ status: string; hidden: boolean; hidden_reason: string; stars: number }];
    expect(row).toMatchObject({
      status: 'COMPLETED',
      hidden: true,
      hidden_reason: 'RESOLVED_DISPUTE',
      stars: 1,
    });
  });

  it('lets admins hide and restore a review without changing its stars (FR-ADM-06)', async () => {
    const taskId = await hireTrainee();
    await complete(taskId).expect(200);
    const rated = await request(server)
      .post(`/api/ratings/tasks/${taskId}`)
      .set('Cookie', employer)
      .send({ stars: 4, comment: 'Call me on 0788 000 111 for more work.', tags: [] })
      .expect(201);
    const ratingId = rated.body.rating.id as string;

    await request(server).get('/api/admin/reviews').set('Cookie', trainee).expect(403);
    await request(server)
      .post(`/api/admin/reviews/${ratingId}/hide`)
      .set('Cookie', admin)
      .send({ reason: 'NOT_A_REASON' })
      .expect(400);
    const hidden = await request(server)
      .post(`/api/admin/reviews/${ratingId}/hide`)
      .set('Cookie', admin)
      .send({ reason: 'CONTACT_INFO' })
      .expect(200);
    expect(hidden.body.review).toMatchObject({
      hidden: true,
      hiddenReason: 'CONTACT_INFO',
      stars: 4,
    });
    const list = await request(server)
      .get('/api/admin/reviews?tab=HIDDEN')
      .set('Cookie', admin)
      .expect(200);
    expect(list.body.counts).toEqual({ ALL: 1, VISIBLE: 0, HIDDEN: 1 });
    expect(list.body.reviews).toHaveLength(1);

    const restored = await request(server)
      .delete(`/api/admin/reviews/${ratingId}/hide`)
      .set('Cookie', admin)
      .expect(200);
    expect(restored.body.review).toMatchObject({ hidden: false, hiddenReason: null, stars: 4 });
  });

  it('reports the period and exports CSV for admins only (FR-ADM-09)', async () => {
    const taskId = await hireTrainee();
    await complete(taskId).expect(200);
    await request(server).get('/api/admin/reports').set('Cookie', employer).expect(403);
    await request(server)
      .get('/api/admin/reports?period=CUSTOM&from=2026-12-10')
      .set('Cookie', admin)
      .expect(400);

    const report = await request(server).get('/api/admin/reports').set('Cookie', admin).expect(200);
    expect(report.body.period.preset).toBe('THIS_MONTH');
    expect(report.body.tasks).toMatchObject({ posted: 1, approved: 1, completed: 1 });
    expect(report.body.postingFees.totalRwf).toBeGreaterThan(0);
    expect(report.body.skills.top[0]).toMatchObject({ name: 'React', count: 1 });
    expect(report.body.accounts.trainees).toBe(2);

    const csv = await request(server)
      .get('/api/admin/reports/export?reports=TASKS,SKILLS')
      .set('Cookie', admin)
      .expect(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.headers['content-disposition']).toMatch(/up-skills-hub-report-.*\.csv/);
    expect(csv.text).toContain('Most requested skills in tasks');
    expect(csv.text).not.toContain('Registrations by program');
    await request(server)
      .get('/api/admin/reports/export?reports=NOPE')
      .set('Cookie', admin)
      .expect(400);
  });
});
