import { MemberKind } from '@up-skills-hub/shared';
import request from 'supertest';
import { type App } from 'supertest/types';
import { TaskExpiryService } from '../src/modules/tasks/task-expiry.service';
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

const PDF = Buffer.from('%PDF-1.4\n%test brief\n');
const COVER = 'I built five responsive company sites with React and Tailwind at Up Skills Hub.';

describe('Browsing and applying (e2e, M3, M4, E2, M2 Hire Now)', () => {
  let ctx: TestApp;
  let server: App;
  let admin: string;
  let employer: string;
  let trainee: string;
  let skillIds: string[];

  const login = async (path: string, body: object) =>
    cookiesFrom((await request(server).post(path).send(body).expect(200)).headers['set-cookie']);

  /** Posts, pays and (unless told otherwise) approves a task; returns its id. */
  const postTask = async (
    overrides: Record<string, unknown> = {},
    { approve = true, pay = true, cookie = employer } = {},
  ) => {
    const data = JSON.stringify({
      title: 'Build company website',
      description: 'A responsive five-page website for our retail software business in Kigali.',
      skillIds: [skillIds[0]],
      budgetRwf: 300_000,
      deadlineKind: 'DAYS',
      deadlineDays: 14,
      deadlineDate: null,
      keepAttachments: [],
      ...overrides,
    });
    const created = await request(server)
      .post('/api/employer/tasks')
      .set('Cookie', cookie)
      .field('data', data)
      .attach('attachments', PDF, 'brief.pdf')
      .expect(201);
    const id = created.body.task.id as string;
    if (pay) {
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
    }
    if (pay && approve) {
      await request(server).post(`/api/admin/tasks/${id}/approve`).set('Cookie', admin).expect(200);
    }
    return id;
  };
  const apply = (taskId: string, cookie = trainee, body: object = {}) =>
    request(server)
      .post(`/api/trainee/jobs/${taskId}/application`)
      .set('Cookie', cookie)
      .send({ coverMessage: COVER, proposedPriceRwf: 280_000, deliveryDays: 7, ...body });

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
    await createTrainee(ctx.db);
    trainee = await login('/api/auth/login/trainee', {
      memberId: 'USH-2026-0001',
      password: PASSWORD,
    });
    skillIds = (
      (await ctx.db.query(
        `SELECT id FROM skills WHERE visible AND name IN ('React', 'Figma') ORDER BY name DESC`,
      )) as { id: string }[]
    ).map((row) => row.id);
  });

  describe('M3 Browse Jobs', () => {
    it('lists only open tasks, with filters, search and sorting', async () => {
      const open = await postTask();
      const cheap = await postTask({
        title: 'Design a logo',
        skillIds: [skillIds[1]],
        budgetRwf: 50_000,
        deadlineDays: 40,
      });
      await postTask({ title: 'Waiting for approval' }, { approve: false });
      await postTask({ title: 'Unpaid draft' }, { pay: false });

      const all = await request(server).get('/api/jobs').expect(200);
      expect(all.body.total).toBe(2);
      expect(all.body.jobs[0]).toMatchObject({
        id: cheap,
        title: 'Design a logo',
        budgetRwf: 50_000,
        employer: { name: 'Test Employer Ltd', logoUrl: null },
        applicantCount: 0,
      });
      expect(all.body.jobs[1].daysLeft).toBe(14);
      expect(all.body.skillCounts).toEqual(
        expect.arrayContaining([expect.objectContaining({ name: 'React', count: 1 })]),
      );
      // The list never carries the attachments or the full description.
      expect(all.body.jobs[1]).not.toHaveProperty('attachments');

      const ids = async (query: string) =>
        (
          (await request(server).get(`/api/jobs?${query}`).expect(200)).body.jobs as {
            id: string;
          }[]
        ).map((job) => job.id);
      expect(await ids(`skill=${skillIds[0]}`)).toEqual([open]);
      expect(await ids('budget=UNDER_100K')).toEqual([cheap]);
      expect(await ids('deadline=FROM_7_TO_30_DAYS')).toEqual([open]);
      expect(await ids('deadline=OVER_30_DAYS')).toEqual([cheap]);
      expect(await ids('q=logo')).toEqual([cheap]);
      expect(await ids('q=Test%20Employer')).toHaveLength(2);
      expect(await ids('sort=BUDGET_HIGH')).toEqual([open, cheap]);
      expect(await ids('sort=DEADLINE_SOON')).toEqual([open, cheap]);
      await request(server).get('/api/jobs?budget=CHEAP').expect(400);
    });

    it('hides tasks whose deadline passed, and the daily job expires them', async () => {
      const id = await postTask();
      await apply(id).expect(201);
      await ctx.db.query(`UPDATE tasks SET deadline_on = current_date - 2 WHERE id = $1`, [id]);
      expect((await request(server).get('/api/jobs').expect(200)).body.total).toBe(0);
      await apply(id, trainee, {}).expect(409);

      expect(await ctx.app.get(TaskExpiryService).expireOverdue()).toBe(1);
      const [task] = (await ctx.db.query(`SELECT status FROM tasks WHERE id = $1`, [id])) as [
        { status: string },
      ];
      expect(task.status).toBe('EXPIRED');
      const mail = ctx.mailer.lastTo('boss@example.com');
      expect(mail?.subject).toBe('Applications closed: Build company website');
      expect(mail?.text).toContain('with 1 application');
      expect(await ctx.app.get(TaskExpiryService).expireOverdue()).toBe(0);
    });
  });

  describe('M4 task details and applying', () => {
    it('shows visitors the task without files and asks them to sign in', async () => {
      const id = await postTask();
      const res = await request(server).get(`/api/jobs/${id}`).expect(200);
      expect(res.body.job).toMatchObject({
        id,
        status: 'OPEN',
        deadlineDays: 14,
        attachments: [],
        viewer: { canApply: false, block: 'SIGNED_OUT', application: null, isOwner: false },
      });
      const drafts = await postTask({ title: 'In review' }, { approve: false });
      await request(server).get(`/api/jobs/${drafts}`).expect(404);
      await request(server).get(`/api/jobs/${drafts}`).set('Cookie', trainee).expect(404);
      // Before approval only its employer and admins can open it (E2 links every task).
      const draftAsOwner = await request(server)
        .get(`/api/jobs/${drafts}`)
        .set('Cookie', employer)
        .expect(200);
      expect(draftAsOwner.body.job).toMatchObject({
        status: 'PENDING_APPROVAL',
        deadlineOn: null,
        postedAt: null,
        rejectMessage: null,
        viewer: { isOwner: true, canApply: false },
      });
      await request(server).get(`/api/jobs/${drafts}`).set('Cookie', admin).expect(200);
      // The owner and admins can read it once it was approved, whatever happens next.
      const asOwner = await request(server)
        .get(`/api/jobs/${id}`)
        .set('Cookie', employer)
        .expect(200);
      expect(asOwner.body.job.viewer).toMatchObject({ isOwner: true, block: 'NOT_TRAINEE' });
      expect(asOwner.body.job.attachments).toHaveLength(1);
    });

    it('lets a trainee apply once, withdraw and apply again; employers are told', async () => {
      const id = await postTask();
      const before = await request(server)
        .get(`/api/jobs/${id}`)
        .set('Cookie', trainee)
        .expect(200);
      expect(before.body.job.viewer).toMatchObject({ canApply: true, block: null });
      const file = before.body.job.attachments[0].url as string;
      await request(server).get(file).set('Cookie', trainee).expect(200);

      await request(server)
        .post(`/api/trainee/jobs/${id}/application`)
        .set('Cookie', employer)
        .send({})
        .expect(403);
      await apply(id, trainee, { coverMessage: 'Too short' }).expect(400);
      await apply(id, trainee, { proposedPriceRwf: 12.5 }).expect(400);
      const applied = await apply(id, trainee, {
        proposedPriceRwf: null,
        deliveryDays: null,
      }).expect(201);
      expect(applied.body.application).toMatchObject({
        status: 'PENDING',
        coverMessage: COVER,
        proposedPriceRwf: null,
      });
      await apply(id).expect(409);
      expect(ctx.mailer.lastTo('boss@example.com')?.subject).toBe(
        'New application: Build company website',
      );

      const after = await request(server).get(`/api/jobs/${id}`).set('Cookie', trainee).expect(200);
      expect(after.body.job).toMatchObject({
        applicantCount: 1,
        viewer: { canApply: false, block: null, application: { status: 'PENDING' } },
      });

      const withdrawn = await request(server)
        .delete(`/api/trainee/jobs/${id}/application`)
        .set('Cookie', trainee)
        .expect(200);
      expect(withdrawn.body.application.status).toBe('WITHDRAWN');
      expect((await request(server).get('/api/jobs').expect(200)).body.jobs[0].applicantCount).toBe(
        0,
      );
      await request(server)
        .delete(`/api/trainee/jobs/${id}/application`)
        .set('Cookie', trainee)
        .expect(409);
      const again = await apply(id).expect(201);
      expect(again.body.application).toMatchObject({ status: 'PENDING', deliveryDays: 7 });
    });

    it('lets interns apply too and shows the applicant card', async () => {
      const id = await postTask();
      await createTrainee(ctx.db, { memberId: 'USH-INT-2026-0001', email: 'intern@example.com' });
      const intern = await login('/api/auth/login/trainee', {
        memberId: 'USH-INT-2026-0001',
        password: PASSWORD,
      });
      const [profile] = (await ctx.db.query(
        `SELECT kind FROM trainee_profiles p JOIN users u ON u.id = p.user_id WHERE u.email = 'intern@example.com'`,
      )) as [{ kind: string }];
      expect(profile.kind).toBe(MemberKind.INTERN);
      await apply(id, intern).expect(201);
      const card = await request(server)
        .get('/api/trainee/applicant-card')
        .set('Cookie', intern)
        .expect(200);
      expect(card.body.card).toMatchObject({ fullName: 'Test Trainee', slug: null });
      await request(server).get('/api/trainee/applicant-card').set('Cookie', employer).expect(403);
    });
  });

  describe('E2 My Jobs and cancelling', () => {
    it('lists the employer tasks by tab with applicant counts', async () => {
      const open = await postTask();
      await postTask({ title: 'In review' }, { approve: false });
      await postTask({ title: 'Unpaid' }, { pay: false });
      const discarded = await postTask({ title: 'Thrown away' }, { pay: false });
      await request(server)
        .delete(`/api/employer/tasks/${discarded}`)
        .set('Cookie', employer)
        .expect(204);
      await apply(open).expect(201);

      await request(server).get('/api/employer/jobs').set('Cookie', trainee).expect(403);
      const all = await request(server)
        .get('/api/employer/jobs')
        .set('Cookie', employer)
        .expect(200);
      expect(all.body.counts).toMatchObject({
        ALL: 3,
        PENDING_PAYMENT: 1,
        PENDING_APPROVAL: 1,
        OPEN: 1,
        CLOSED: 0,
      });
      expect(all.body.jobs.map((job: { title: string }) => job.title)).not.toContain('Thrown away');
      const openTab = await request(server)
        .get('/api/employer/jobs?tab=OPEN')
        .set('Cookie', employer)
        .expect(200);
      expect(openTab.body.jobs).toEqual([
        expect.objectContaining({ id: open, applicantCount: 1, cancel: 'NO_REFUND' }),
      ]);
      const search = await request(server)
        .get('/api/employer/jobs?q=review')
        .set('Cookie', employer)
        .expect(200);
      expect(search.body.jobs).toEqual([
        expect.objectContaining({ title: 'In review', cancel: 'REFUND' }),
      ]);
    });

    it('refunds before approval, keeps the fee once open and tells applicants', async () => {
      const inReview = await postTask({ title: 'In review' }, { approve: false });
      const refunded = await request(server)
        .post(`/api/employer/tasks/${inReview}/cancel`)
        .set('Cookie', employer)
        .expect(200);
      expect(refunded.body).toEqual({ refunded: true });
      const [payment] = (await ctx.db.query(
        `SELECT status FROM payments WHERE task_id = $1 AND status <> 'FAILED'`,
        [inReview],
      )) as [{ status: string }];
      expect(payment.status).toBe('REFUNDED');

      const open = await postTask();
      await apply(open).expect(201);
      await createUser(ctx.db, 'EMPLOYER', 'other@example.com');
      const other = await login('/api/auth/login/employer', {
        email: 'other@example.com',
        password: PASSWORD,
      });
      await request(server)
        .post(`/api/employer/tasks/${open}/cancel`)
        .set('Cookie', other)
        .expect(404);
      const kept = await request(server)
        .post(`/api/employer/tasks/${open}/cancel`)
        .set('Cookie', employer)
        .expect(200);
      expect(kept.body).toEqual({ refunded: false });
      expect(ctx.mailer.lastTo('trainee@example.com')?.subject).toBe(
        'Task cancelled: Build company website',
      );
      await request(server)
        .post(`/api/employer/tasks/${open}/cancel`)
        .set('Cookie', employer)
        .expect(409);
      // The applicant can still read what they applied to.
      const view = await request(server)
        .get(`/api/jobs/${open}`)
        .set('Cookie', trainee)
        .expect(200);
      expect(view.body.job).toMatchObject({ status: 'CANCELLED', viewer: { canApply: false } });
    });
  });

  describe('M2 Hire Now invites', () => {
    it('invites a public trainee to an open task once', async () => {
      const open = await postTask();
      await postTask({ title: 'In review' }, { approve: false });
      await ctx.db.query(
        `UPDATE trainee_profiles SET slug = 'test-trainee', show_publicly = true, photo_url = 'x.png', bio = 'Bio'`,
      );

      await request(server)
        .get('/api/employer/invitable-tasks?slug=test-trainee')
        .set('Cookie', trainee)
        .expect(403);
      await request(server)
        .get('/api/employer/invitable-tasks?slug=nobody')
        .set('Cookie', employer)
        .expect(404);
      const list = await request(server)
        .get('/api/employer/invitable-tasks?slug=test-trainee')
        .set('Cookie', employer)
        .expect(200);
      expect(list.body.tasks).toEqual([
        expect.objectContaining({ id: open, invited: false, applied: false }),
      ]);

      const invited = await request(server)
        .post(`/api/employer/tasks/${open}/invites`)
        .set('Cookie', employer)
        .send({ slug: 'test-trainee' })
        .expect(201);
      expect(invited.body.tasks[0].invited).toBe(true);
      const mail = ctx.mailer.lastTo('trainee@example.com');
      expect(mail?.subject).toBe('Test Employer Ltd invited you to apply: Build company website');
      expect(mail?.text).toContain(`/jobs/${open}`);
      await request(server)
        .post(`/api/employer/tasks/${open}/invites`)
        .set('Cookie', employer)
        .send({ slug: 'test-trainee' })
        .expect(409);

      const view = await request(server)
        .get(`/api/jobs/${open}`)
        .set('Cookie', trainee)
        .expect(200);
      expect(view.body.job.viewer.invited).toBe(true);
    });
  });
});
