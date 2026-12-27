import { UserStatus } from '@up-skills-hub/shared';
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

const PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a4c40000000049454e44ae426082',
  'hex',
);
const PDF = Buffer.from('%PDF-1.4\n%test brief\n');
const SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');

describe('Posting and paying (e2e, E7, M5–M7, AD4, AD6, AD11 fees)', () => {
  let ctx: TestApp;
  let server: App;
  let admin: string;
  let employer: string;
  let skillIds: string[];

  const login = async (path: string, body: object) =>
    cookiesFrom((await request(server).post(path).send(body).expect(200)).headers['set-cookie']);
  const loginEmployer = (email: string) =>
    login('/api/auth/login/employer', { email, password: PASSWORD });

  const form = (overrides: Record<string, unknown> = {}) =>
    JSON.stringify({
      title: 'Build company website',
      description: 'A responsive five-page website for our retail software business in Kigali.',
      skillIds: skillIds.slice(0, 2),
      budgetRwf: 300_000,
      deadlineKind: 'DAYS',
      deadlineDays: 14,
      deadlineDate: null,
      keepAttachments: [],
      ...overrides,
    });
  const createTask = async (cookie = employer, overrides: Record<string, unknown> = {}) =>
    (
      await request(server)
        .post('/api/employer/tasks')
        .set('Cookie', cookie)
        .field('data', form(overrides))
        .expect(201)
    ).body.task as { id: string; reference: string; feeRwf: number; status: string };
  const pay = async (taskId: string, answer: 'APPROVE' | 'DECLINE' = 'APPROVE') => {
    const started = await request(server)
      .post(`/api/employer/tasks/${taskId}/payments`)
      .set('Cookie', employer)
      .send({ method: 'MTN_MOMO', phone: '0788 412 905' })
      .expect(201);
    const { body } = await request(server)
      .post(`/api/employer/payments/${started.body.payment.id}/simulate`)
      .set('Cookie', employer)
      .send({ answer })
      .expect(200);
    return body.payment as { id: string; status: string; reference: string };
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
    await createUser(ctx.db, 'ADMIN', 'admin@example.com');
    admin = await loginAsAdmin(server, ctx.mailer);
    await createUser(ctx.db, 'EMPLOYER', 'boss@example.com');
    employer = await loginEmployer('boss@example.com');
    skillIds = (
      (await ctx.db.query(
        `SELECT id FROM skills WHERE visible AND name IN ('React', 'Figma', 'Node.js') ORDER BY name = 'Node.js', name`,
      )) as { id: string }[]
    ).map((row) => row.id);
  });

  describe('AD11 fees', () => {
    it('shows the defaults to admins only and records each change', async () => {
      await request(server).get('/api/admin/settings/fees').set('Cookie', employer).expect(403);
      const res = await request(server)
        .get('/api/admin/settings/fees')
        .set('Cookie', admin)
        .expect(200);
      expect(res.body).toEqual({
        fees: { feePercent: 1, minimumFeeRwf: 500, minimumBudgetRwf: 10_000, trainingFeeDueDay: 5 },
        history: [],
      });

      await request(server)
        .put('/api/admin/settings/fees')
        .set('Cookie', admin)
        .send({
          feePercent: 1.25,
          minimumFeeRwf: 500,
          minimumBudgetRwf: 10_000,
          trainingFeeDueDay: 5,
        })
        .expect(400);
      const saved = await request(server)
        .put('/api/admin/settings/fees')
        .set('Cookie', admin)
        .send({
          feePercent: 1.5,
          minimumFeeRwf: 500,
          minimumBudgetRwf: 20_000,
          trainingFeeDueDay: 5,
        })
        .expect(200);
      expect(saved.body.fees).toEqual({
        feePercent: 1.5,
        minimumFeeRwf: 500,
        minimumBudgetRwf: 20_000,
        trainingFeeDueDay: 5,
      });
      expect(saved.body.history).toEqual([
        expect.objectContaining({ field: 'FEE_PERCENT', from: 1, to: 1.5 }),
        expect.objectContaining({ field: 'MINIMUM_BUDGET', from: 10_000, to: 20_000 }),
      ]);

      // New tasks use the new rules: 1.5% of 300,000 and a 20,000 minimum budget.
      expect((await createTask()).feeRwf).toBe(4_500);
      await request(server)
        .post('/api/employer/tasks')
        .set('Cookie', employer)
        .field('data', form({ budgetRwf: 15_000 }))
        .expect(400);
    });
  });

  describe('E7 company profile', () => {
    it('lets the employer edit their details and logo, never a trainee', async () => {
      const trainee = await (async () => {
        await createTrainee(ctx.db);
        return login('/api/auth/login/trainee', { memberId: 'USH-2026-0001', password: PASSWORD });
      })();
      await request(server).get('/api/employer/company').set('Cookie', trainee).expect(403);

      const res = await request(server)
        .put('/api/employer/company')
        .set('Cookie', employer)
        .send({
          name: 'Imena Ltd',
          industry: 'INFORMATION_TECHNOLOGY',
          district: 'GASABO',
          description: 'Imena builds retail software for growing businesses in Kigali.',
          website: 'https://imena.rw',
          tin: '',
          contactPerson: 'Diane Uwase',
          phone: '0788 412 905',
        })
        .expect(200);
      expect(res.body.profile).toMatchObject({
        name: 'Imena Ltd',
        industry: 'INFORMATION_TECHNOLOGY',
        district: 'GASABO',
        tin: null,
        email: 'boss@example.com',
        type: 'COMPANY',
      });
      await request(server)
        .put('/api/employer/company')
        .set('Cookie', employer)
        .send({ ...res.body.profile, website: 'javascript:alert(1)', phone: '0788412905' })
        .expect(400);

      await request(server)
        .put('/api/employer/company/logo')
        .set('Cookie', employer)
        .attach('logo', SVG, 'logo.svg')
        .expect(400);
      const logo = await request(server)
        .put('/api/employer/company/logo')
        .set('Cookie', employer)
        .attach('logo', PNG, 'logo.png')
        .expect(200);
      const url = logo.body.profile.logoUrl as string;
      expect(url).toMatch(/^\/api\/employers\/logos\//);
      await request(server).get(url).expect(200);
      await request(server).get('/api/employers/logos/../../etc/passwd').expect(404);
    });
  });

  describe('M5 posting', () => {
    it('is for approved employers only', async () => {
      await request(server).get('/api/employer/posting').expect(401);
      await createUser(ctx.db, 'EMPLOYER', 'pending@example.com', UserStatus.PENDING);
      await ctx.db.query(`UPDATE users SET status = 'ACTIVE' WHERE email = 'pending@example.com'`);
      const pending = await loginEmployer('pending@example.com');
      await ctx.db.query(`UPDATE users SET status = 'PENDING' WHERE email = 'pending@example.com'`);
      await request(server)
        .get('/api/employer/posting')
        .set('Cookie', pending)
        .expect((res) => {
          expect([401, 403]).toContain(res.status);
        });

      const info = await request(server)
        .get('/api/employer/posting')
        .set('Cookie', employer)
        .expect(200);
      expect(info.body).toEqual({
        fees: { feePercent: 1, minimumFeeRwf: 500, minimumBudgetRwf: 10_000, trainingFeeDueDay: 5 },
        employer: { name: 'Test Employer Ltd', logoUrl: null },
      });
    });

    it('validates the form, saves the fee and keeps attachments private', async () => {
      for (const bad of [
        { budgetRwf: 9_999 },
        { skillIds: [] },
        { skillIds: skillIds.concat(skillIds).slice(0, 6) },
        { deadlineKind: 'DATE', deadlineDays: null, deadlineDate: '2020-01-01' },
        { title: 'Hi' },
      ]) {
        await request(server)
          .post('/api/employer/tasks')
          .set('Cookie', employer)
          .field('data', form(bad))
          .expect(400);
      }
      const [hidden] = (await ctx.db.query(
        `UPDATE skills SET visible = false WHERE name = 'Node.js' RETURNING id`,
      )) as [[{ id: string }]];
      await request(server)
        .post('/api/employer/tasks')
        .set('Cookie', employer)
        .field('data', form({ skillIds: [hidden[0].id] }))
        .expect(400);
      await request(server)
        .post('/api/employer/tasks')
        .set('Cookie', employer)
        .field('data', form())
        .attach('attachments', SVG, 'brief.svg')
        .expect(400);

      // 1% of 15,000 is 150: the 500 RWF minimum applies (FR-PST-02).
      expect((await createTask(employer, { budgetRwf: 15_000 })).feeRwf).toBe(500);

      const res = await request(server)
        .post('/api/employer/tasks')
        .set('Cookie', employer)
        .field('data', form())
        .attach('attachments', PDF, 'imena-brief.pdf')
        .expect(201);
      const task = res.body.task;
      expect(task).toMatchObject({
        reference: expect.stringMatching(/^TSK-\d{4}-\d{4}$/),
        status: 'PENDING_PAYMENT',
        budgetRwf: 300_000,
        feeRwf: 3_000,
        deadlineDays: 14,
        deadlineOn: null,
        payment: null,
      });
      const file = task.attachments[0];
      expect(file).toMatchObject({ name: 'imena-brief.pdf', size: PDF.length });
      const download = await request(server).get(file.url).set('Cookie', employer).expect(200);
      expect(download.headers['content-disposition']).toMatch(/^attachment/);
      await request(server).get(file.url).set('Cookie', admin).expect(200);
      await createUser(ctx.db, 'EMPLOYER', 'other@example.com');
      const other = await loginEmployer('other@example.com');
      await request(server).get(file.url).set('Cookie', other).expect(404);
      await request(server).get(`/api/employer/tasks/${task.id}`).set('Cookie', other).expect(404);

      // Editable until paid: drop the file, switch to a date deadline.
      const edited = await request(server)
        .put(`/api/employer/tasks/${task.id}`)
        .set('Cookie', employer)
        .field(
          'data',
          form({
            budgetRwf: 450_000,
            deadlineKind: 'DATE',
            deadlineDays: null,
            deadlineDate: '2099-01-01',
          }),
        )
        .expect((r) => {
          // Far-future dates are refused: at most a year ahead.
          expect(r.status).toBe(400);
        });
      void edited;
      const nextMonth = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
      const ok = await request(server)
        .put(`/api/employer/tasks/${task.id}`)
        .set('Cookie', employer)
        .field(
          'data',
          form({
            budgetRwf: 450_000,
            deadlineKind: 'DATE',
            deadlineDays: null,
            deadlineDate: nextMonth,
          }),
        )
        .expect(200);
      expect(ok.body.task).toMatchObject({
        feeRwf: 4_500,
        deadlineDays: null,
        deadlineOn: nextMonth,
        attachments: [],
      });

      await request(server)
        .delete(`/api/employer/tasks/${task.id}`)
        .set('Cookie', employer)
        .expect(204);
      const gone = await request(server)
        .get(`/api/employer/tasks/${task.id}`)
        .set('Cookie', employer);
      expect(gone.body.task.status).toBe('CANCELLED');
    });
  });

  describe('M6 paying (simulated provider)', () => {
    it('declines, then pays once, and moves the task to approval', async () => {
      const task = await createTask();
      await request(server)
        .post(`/api/employer/tasks/${task.id}/payments`)
        .set('Cookie', employer)
        .send({ method: 'MTN_MOMO', phone: '0731234567' })
        .expect(400);

      const declined = await pay(task.id, 'DECLINE');
      expect(declined).toMatchObject({ status: 'FAILED' });

      const started = await request(server)
        .post(`/api/employer/tasks/${task.id}/payments`)
        .set('Cookie', employer)
        .send({ method: 'AIRTEL_MONEY', phone: '0731234567' })
        .expect(201);
      expect(started.body).toMatchObject({
        checkoutUrl: null,
        payment: {
          status: 'PENDING',
          method: 'AIRTEL_MONEY',
          amountRwf: 3_000,
          phone: '073•••567',
          simulated: true,
          reference: expect.stringMatching(/^AM\d{6}\d{4,}$/),
        },
      });
      // One live attempt at a time.
      await request(server)
        .post(`/api/employer/tasks/${task.id}/payments`)
        .set('Cookie', employer)
        .send({ method: 'MTN_MOMO', phone: '0788412905' })
        .expect(409);
      // Editing waits for the payment.
      await request(server)
        .put(`/api/employer/tasks/${task.id}`)
        .set('Cookie', employer)
        .field('data', form())
        .expect(409);

      const id = started.body.payment.id;
      const paid = await request(server)
        .post(`/api/employer/payments/${id}/simulate`)
        .set('Cookie', employer)
        .send({ answer: 'APPROVE' })
        .expect(200);
      expect(paid.body.payment).toMatchObject({ status: 'PAID', expiresAt: null });
      await request(server)
        .post(`/api/employer/payments/${id}/simulate`)
        .set('Cookie', employer)
        .send({ answer: 'DECLINE' })
        .expect(409);

      const after = await request(server)
        .get(`/api/employer/tasks/${task.id}`)
        .set('Cookie', employer);
      expect(after.body.task).toMatchObject({
        status: 'PENDING_APPROVAL',
        payment: { status: 'PAID' },
      });
      expect(ctx.mailer.lastTo('boss@example.com')?.subject).toBe(
        'Payment received: Build company website',
      );
      expect(ctx.mailer.lastTo('admin@example.com')?.subject).toBe(
        'Task to approve: Build company website',
      );
      await request(server)
        .post(`/api/employer/tasks/${task.id}/payments`)
        .set('Cookie', employer)
        .send({ method: 'MTN_MOMO', phone: '0788412905' })
        .expect(409);

      const receipt = await request(server)
        .get(`/api/employer/payments/${id}/receipt`)
        .set('Cookie', employer)
        .expect(200);
      expect(receipt.body.receipt).toMatchObject({
        task: { title: 'Build company website', budgetRwf: 300_000 },
        employer: { name: 'Test Employer Ltd' },
        payment: { status: 'PAID' },
      });
      await request(server)
        .get(`/api/employer/payments/${declined.id}/receipt`)
        .set('Cookie', employer)
        .expect(404);
    });

    it('times out, cancels, opens a card checkout and refuses forged webhooks', async () => {
      const task = await createTask();
      const started = await request(server)
        .post(`/api/employer/tasks/${task.id}/payments`)
        .set('Cookie', employer)
        .send({ method: 'MTN_MOMO', phone: '0788412905' })
        .expect(201);
      await ctx.db.query(`UPDATE payments SET expires_at = now() - interval '1 second'`);
      const timedOut = await request(server)
        .get(`/api/employer/payments/${started.body.payment.id}`)
        .set('Cookie', employer)
        .expect(200);
      expect(timedOut.body.payment).toMatchObject({ status: 'FAILED', failure: 'TIMED_OUT' });
      await request(server)
        .post(`/api/employer/payments/${started.body.payment.id}/simulate`)
        .set('Cookie', employer)
        .send({ answer: 'APPROVE' })
        .expect(409);

      const card = await request(server)
        .post(`/api/employer/tasks/${task.id}/payments`)
        .set('Cookie', employer)
        .send({ method: 'CARD' })
        .expect(201);
      const ref = (card.body.checkoutUrl as string).split('/').pop();
      const checkout = await request(server)
        .get(`/api/employer/checkout/${ref}`)
        .set('Cookie', employer)
        .expect(200);
      expect(checkout.body).toMatchObject({
        payment: { method: 'CARD', status: 'PENDING' },
        task: { title: 'Build company website' },
      });
      await createUser(ctx.db, 'EMPLOYER', 'other@example.com');
      const other = await loginEmployer('other@example.com');
      await request(server).get(`/api/employer/checkout/${ref}`).set('Cookie', other).expect(404);
      await request(server)
        .post(`/api/employer/payments/${card.body.payment.id}/simulate`)
        .set('Cookie', other)
        .send({ answer: 'APPROVE' })
        .expect(404);
      const cancelled = await request(server)
        .post(`/api/employer/payments/${card.body.payment.id}/cancel`)
        .set('Cookie', employer)
        .expect(200);
      expect(cancelled.body.payment).toMatchObject({ status: 'FAILED', failure: 'CANCELLED' });

      const forged = JSON.stringify({
        eventId: 'evt-1',
        providerRef: ref,
        type: 'PAYMENT_SUCCEEDED',
      });
      await request(server)
        .post('/api/payments/webhooks/simulated')
        .set('Content-Type', 'application/json')
        .set('X-Signature', 'sha256=deadbeef')
        .send(forged)
        .expect(401);
      const task2 = await request(server)
        .get(`/api/employer/tasks/${task.id}`)
        .set('Cookie', employer);
      expect(task2.body.task.status).toBe('PENDING_PAYMENT');
    });
  });

  describe('AD4 approvals and AD6 payments', () => {
    it('approves a paid task and starts its deadline', async () => {
      const task = await createTask();
      await request(server)
        .get('/api/admin/tasks')
        .set('Cookie', admin)
        .expect(200)
        .expect((res) => {
          // Unpaid tasks are the employer's drafts: not in the queue.
          expect(res.body.tasks).toEqual([]);
        });
      await pay(task.id);
      await request(server).get('/api/admin/tasks').set('Cookie', employer).expect(403);
      const list = await request(server).get('/api/admin/tasks').set('Cookie', admin).expect(200);
      expect(list.body.counts).toEqual({ PENDING: 1, APPROVED: 0, REJECTED: 0 });
      expect(list.body.tasks[0]).toMatchObject({
        title: 'Build company website',
        feePaid: true,
        employer: { name: 'Test Employer Ltd' },
      });

      const approved = await request(server)
        .post(`/api/admin/tasks/${task.id}/approve`)
        .set('Cookie', admin)
        .expect(200);
      expect(approved.body.task).toMatchObject({ status: 'OPEN', reviewedBy: expect.any(String) });
      expect(approved.body.task.deadlineOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(ctx.mailer.lastTo('boss@example.com')?.subject).toBe(
        'Your task is live: Build company website',
      );
      await request(server)
        .post(`/api/admin/tasks/${task.id}/approve`)
        .set('Cookie', admin)
        .expect(409);

      // A live task's fee is not refundable (SRD Q3).
      const payments = await request(server)
        .get('/api/admin/payments')
        .set('Cookie', admin)
        .expect(200);
      expect(payments.body.payments[0]).toMatchObject({ status: 'PAID', refundable: false });
      await request(server)
        .post(`/api/admin/payments/${payments.body.payments[0].id}/refund`)
        .set('Cookie', admin)
        .send({ reason: 'DUPLICATE' })
        .expect(409);
    });

    it('rejects with a reason, emails the employer and refunds the fee', async () => {
      const task = await createTask();
      await pay(task.id);
      await request(server)
        .post(`/api/admin/tasks/${task.id}/reject`)
        .set('Cookie', admin)
        .send({ reason: 'OTHER', message: '' })
        .expect(400);
      const rejected = await request(server)
        .post(`/api/admin/tasks/${task.id}/reject`)
        .set('Cookie', admin)
        .send({ reason: 'UNCLEAR_DESCRIPTION', message: 'Please list the five pages.' })
        .expect(200);
      expect(rejected.body.task).toMatchObject({
        status: 'REJECTED',
        rejectReason: 'UNCLEAR_DESCRIPTION',
        rejectMessage: 'Please list the five pages.',
        payment: { status: 'REFUNDED' },
      });
      const mail = ctx.mailer.lastTo('boss@example.com');
      expect(mail?.subject).toBe('Your task was not approved: Build company website');
      expect(mail?.text).toContain('Please list the five pages.');
      expect(mail?.text).toContain('3,000 RWF posting fee has been refunded');
      const audit = (await ctx.db.query(
        `SELECT action FROM audit_logs WHERE action IN ('task.reject', 'payment.refund') ORDER BY action`,
      )) as { action: string }[];
      expect(audit.map((row) => row.action)).toEqual(['payment.refund', 'task.reject']);
    });

    it('lists payments with totals and filters, exports CSV and refunds a task in review', async () => {
      const first = await createTask();
      await pay(first.id, 'DECLINE');
      await pay(first.id);
      const second = await createTask(employer, { title: 'Design a logo', budgetRwf: 120_000 });
      await request(server)
        .post(`/api/employer/tasks/${second.id}/payments`)
        .set('Cookie', employer)
        .send({ method: 'CARD' })
        .expect(201);

      await request(server).get('/api/admin/payments').set('Cookie', employer).expect(403);
      const all = await request(server).get('/api/admin/payments').set('Cookie', admin).expect(200);
      expect(all.body.total).toBe(3);
      expect(all.body.totals).toEqual({
        collectedRwf: 3_000,
        pendingRwf: 1_200,
        failedCount: 1,
        refundedCount: 0,
      });
      const paidOnly = await request(server)
        .get('/api/admin/payments?status=PAID')
        .set('Cookie', admin)
        .expect(200);
      expect(paidOnly.body.payments).toHaveLength(1);
      expect(paidOnly.body.totals.failedCount).toBe(1); // Totals ignore the status filter.
      const cards = await request(server)
        .get('/api/admin/payments?method=CARD')
        .set('Cookie', admin)
        .expect(200);
      expect(cards.body.payments.map((p: { method: string }) => p.method)).toEqual(['CARD']);
      const future = await request(server)
        .get('/api/admin/payments?from=2099-01-01')
        .set('Cookie', admin)
        .expect(200);
      expect(future.body.total).toBe(0);

      const csv = await request(server)
        .get('/api/admin/payments/export')
        .set('Cookie', admin)
        .expect(200);
      expect(csv.headers['content-type']).toMatch(/text\/csv/);
      expect(csv.text).toContain('Build company website');
      expect(csv.text.split('\r\n').filter(Boolean)).toHaveLength(4);

      const paid = paidOnly.body.payments[0];
      expect(paid.refundable).toBe(true);
      await request(server)
        .post(`/api/admin/payments/${paid.id}/refund`)
        .set('Cookie', admin)
        .send({ reason: 'OTHER', note: '' })
        .expect(400);
      const refunded = await request(server)
        .post(`/api/admin/payments/${paid.id}/refund`)
        .set('Cookie', admin)
        .send({ reason: 'DUPLICATE', note: 'Paid twice by mistake.' })
        .expect(200);
      expect(refunded.body.payment).toMatchObject({
        status: 'REFUNDED',
        refundReason: 'DUPLICATE',
        refundable: false,
        task: { status: 'CANCELLED' },
      });
    });
  });
});
