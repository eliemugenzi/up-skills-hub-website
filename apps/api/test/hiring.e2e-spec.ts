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

describe('Hiring (e2e, E3 Applicants, T3 My jobs)', () => {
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
  const applicants = (taskId: string, query = '', cookie = employer) =>
    request(server).get(`/api/employer/tasks/${taskId}/applicants${query}`).set('Cookie', cookie);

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

  it('only the task owner sees its applicants, without contact details', async () => {
    const taskId = await postOpenTask();
    await apply(taskId, trainee);

    await request(server).get(`/api/employer/tasks/${taskId}/applicants`).expect(401);
    await applicants(taskId, '', trainee).expect(403);
    await applicants(taskId, '', other).expect(404);

    const res = await applicants(taskId).expect(200);
    expect(res.body.task).toMatchObject({ id: taskId, status: 'OPEN', canHire: true, hired: null });
    expect(res.body.counts).toEqual({ ALL: 1, SHORTLISTED: 0, DECLINED: 0 });
    expect(res.body.applicants[0]).toMatchObject({
      status: 'PENDING',
      coverMessage: COVER,
      proposedPriceRwf: 280_000,
      trainee: { fullName: 'Test Trainee', rating: null, completedTasks: 0, slug: null },
    });
    const body = JSON.stringify(res.body);
    expect(body).not.toContain('trainee@example.com');
    expect(body).not.toContain('USH-2026-0001');
  });

  it('shortlists, declines and restores, with tabs and sorting', async () => {
    const taskId = await postOpenTask();
    const first = await apply(taskId, trainee, 280_000);
    const cheaper = await apply(taskId, second, 250_000);

    const review = (id: string, status: string, cookie = employer) =>
      request(server)
        .patch(`/api/employer/applications/${id}`)
        .set('Cookie', cookie)
        .send({ status });
    await review(first, 'SHORTLISTED', other).expect(404);
    await review(first, 'SELECTED').expect(400);
    await review(first, 'SHORTLISTED').expect(200);
    await review(cheaper, 'DECLINED').expect(200);

    const shortlisted = await applicants(taskId, '?tab=SHORTLISTED').expect(200);
    expect(shortlisted.body.counts).toEqual({ ALL: 2, SHORTLISTED: 1, DECLINED: 1 });
    expect(shortlisted.body.applicants.map((a: { id: string }) => a.id)).toEqual([first]);

    const byPrice = await applicants(taskId, '?sort=PRICE').expect(200);
    expect(byPrice.body.applicants.map((a: { id: string }) => a.id)).toEqual([cheaper, first]);

    // The trainee sees a decline as "not selected" and shortlisting as pending.
    const mine = await request(server).get('/api/trainee/jobs').set('Cookie', second).expect(200);
    expect(mine.body.applied[0]).toMatchObject({ status: 'NOT_SELECTED', canWithdraw: false });
    const firstView = await request(server).get('/api/trainee/jobs').set('Cookie', trainee);
    expect(firstView.body.applied[0]).toMatchObject({ status: 'PENDING', canWithdraw: true });

    await review(cheaper, 'PENDING').expect(200);
    expect((await applicants(taskId, '?tab=DECLINED')).body.applicants).toEqual([]);
  });

  it('hires one applicant: the task starts, the others are told it is filled', async () => {
    const taskId = await postOpenTask();
    const chosen = await apply(taskId, trainee);
    const passed = await apply(taskId, second);
    await request(server)
      .patch(`/api/employer/applications/${passed}`)
      .set('Cookie', employer)
      .send({ status: 'DECLINED' })
      .expect(200);

    const hire = (id: string, body: object = { agreedBudgetRwf: 290_000, deliveryDays: 10 }) =>
      request(server)
        .post(`/api/employer/applications/${id}/hire`)
        .set('Cookie', employer)
        .send(body);
    await hire(chosen, { agreedBudgetRwf: 500, deliveryDays: 10 }).expect(400);
    await hire(passed).expect(409);
    await request(server)
      .post(`/api/employer/applications/${chosen}/hire`)
      .set('Cookie', other)
      .send({ agreedBudgetRwf: 290_000, deliveryDays: 10 })
      .expect(404);

    const hired = await hire(chosen).expect(200);
    expect(hired.body.hired).toMatchObject({
      applicationId: chosen,
      fullName: 'Test Trainee',
      agreedBudgetRwf: 290_000,
      doneMarkedAt: null,
    });
    expect(hired.body.hired.dueOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    const after = await applicants(taskId).expect(200);
    expect(after.body.task).toMatchObject({ status: 'IN_PROGRESS', canHire: false });
    expect(after.body.task.hired.applicationId).toBe(chosen);
    const statuses = Object.fromEntries(
      after.body.applicants.map((a: { id: string; status: string }) => [a.id, a.status]),
    );
    expect(statuses).toEqual({ [chosen]: 'SELECTED', [passed]: 'NOT_SELECTED' });

    // A second hire, or reviewing once the task started, is refused.
    await hire(passed).expect(409);
    await request(server)
      .patch(`/api/employer/applications/${passed}`)
      .set('Cookie', employer)
      .send({ status: 'SHORTLISTED' })
      .expect(409);
    // The hired trainee can't withdraw any more.
    await request(server)
      .delete(`/api/trainee/jobs/${taskId}/application`)
      .set('Cookie', trainee)
      .expect(409);

    expect(ctx.mailer.lastTo('trainee@example.com')?.subject).toBe(
      "You're hired: Build company website",
    );
    expect(ctx.mailer.lastTo('second@example.com')?.subject).toBe(
      'Task filled: Build company website',
    );
    const audit = (await ctx.db.query(
      `SELECT action FROM audit_logs WHERE entity_id = $1 AND action = 'task.hire'`,
      [taskId],
    )) as unknown[];
    expect(audit).toHaveLength(1);

    const badge = await request(server)
      .get('/api/employer/nav-counts')
      .set('Cookie', employer)
      .expect(200);
    expect(badge.body).toEqual({ newApplicants: 0 });
    const tasks = await request(server)
      .get('/api/employer/applicant-tasks')
      .set('Cookie', employer)
      .expect(200);
    expect(tasks.body.tasks[0]).toMatchObject({
      id: taskId,
      status: 'IN_PROGRESS',
      applicantCount: 2,
      toReview: 0,
      hiredName: 'Test Trainee',
    });
  });

  it('can not hire someone who withdrew', async () => {
    const taskId = await postOpenTask();
    const id = await apply(taskId, trainee);
    await request(server)
      .delete(`/api/trainee/jobs/${taskId}/application`)
      .set('Cookie', trainee)
      .expect(200);
    await request(server)
      .post(`/api/employer/applications/${id}/hire`)
      .set('Cookie', employer)
      .send({ agreedBudgetRwf: 290_000, deliveryDays: 10 })
      .expect(404);
  });

  it('T3: the hired trainee sees the task as active and marks the work done', async () => {
    const taskId = await postOpenTask();
    const id = await apply(taskId, trainee);
    await apply(taskId, second);

    const before = await request(server)
      .get('/api/trainee/jobs')
      .set('Cookie', trainee)
      .expect(200);
    expect(before.body.counts).toEqual({ APPLIED: 1, ACTIVE: 0, COMPLETED: 0 });
    await request(server)
      .post(`/api/trainee/jobs/${taskId}/done`)
      .set('Cookie', trainee)
      .expect(404);

    await request(server)
      .post(`/api/employer/applications/${id}/hire`)
      .set('Cookie', employer)
      .send({ agreedBudgetRwf: 290_000, deliveryDays: 10 })
      .expect(200);

    const active = await request(server)
      .get('/api/trainee/jobs?tab=ACTIVE')
      .set('Cookie', trainee)
      .expect(200);
    expect(active.body.counts).toEqual({ APPLIED: 1, ACTIVE: 1, COMPLETED: 0 });
    expect(active.body.active[0]).toMatchObject({
      taskId,
      status: 'IN_PROGRESS',
      agreedBudgetRwf: 290_000,
      daysLeft: 10,
      doneMarkedAt: null,
      employer: { name: 'Test Employer Ltd' },
    });
    const applied = await request(server).get('/api/trainee/jobs').set('Cookie', trainee);
    expect(applied.body.applied[0].status).toBe('HIRED');

    // Only the hired trainee marks it done; employers can't use the trainee route.
    await request(server)
      .post(`/api/trainee/jobs/${taskId}/done`)
      .set('Cookie', second)
      .expect(404);
    await request(server)
      .post(`/api/trainee/jobs/${taskId}/done`)
      .set('Cookie', employer)
      .expect(403);
    const done = await request(server)
      .post(`/api/trainee/jobs/${taskId}/done`)
      .set('Cookie', trainee)
      .expect(200);
    expect(done.body.doneMarkedAt).toEqual(expect.any(String));
    expect(ctx.mailer.lastTo('boss@example.com')?.subject).toBe(
      'Work marked done: Build company website',
    );
    // Marking again keeps the first time.
    const again = await request(server)
      .post(`/api/trainee/jobs/${taskId}/done`)
      .set('Cookie', trainee)
      .expect(200);
    expect(again.body.doneMarkedAt).toBe(done.body.doneMarkedAt);
    const summary = await applicants(taskId).expect(200);
    expect(summary.body.task.hired.doneMarkedAt).toBe(done.body.doneMarkedAt);
  });

  it('serves applicant photos only to employers they applied to', async () => {
    const taskId = await postOpenTask();
    await apply(taskId, trainee);
    const name = '00000000-0000-4000-8000-000000000001.png';
    await ctx.db.query(
      `UPDATE trainee_profiles SET photo_url = $1 WHERE member_id = 'USH-2026-0001'`,
      [name],
    );
    await ctx.storage.put(`talent/${name}`, Buffer.from('png'), 'image/png');

    await request(server)
      .get(`/api/employer/applicant-files/${name}`)
      .set('Cookie', employer)
      .expect(200);
    await request(server)
      .get(`/api/employer/applicant-files/${name}`)
      .set('Cookie', other)
      .expect(404);
    await request(server)
      .get('/api/employer/applicant-files/not-a-file.png')
      .set('Cookie', employer)
      .expect(404);
  });
});
