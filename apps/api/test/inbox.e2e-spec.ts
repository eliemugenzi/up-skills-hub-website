import { InboxStatus, Role } from '@up-skills-hub/shared';
import request from 'supertest';
import { type App } from 'supertest/types';
import {
  cookiesFrom,
  createTestApp,
  createUser,
  loginAsAdmin,
  PASSWORD,
  resetDatabase,
  seedSiteContent,
  type TestApp,
} from './test-app';

const CONTACT = {
  fullName: 'Test Sender',
  email: 'Sender@Example.com',
  phone: '0788123456',
  subject: 'Weekend classes?',
  message: 'Hello team,\nDo you run Saturday classes?',
  consent: true,
};
const SERVICE = {
  fullName: 'Test Client',
  organisation: 'Test Café',
  phone: '0788654321',
  email: 'client@example.com',
  serviceSlug: 'website-app-creation',
  description: 'A menu website with reservations.',
  budget: 800000,
  consent: true,
};

describe('AD10 inbox (e2e, FR-ADM-07, FR-CNT-02, FR-SRV-02)', () => {
  let ctx: TestApp;
  let server: App;
  let admin: string;

  const as = (cookies: string) => ({
    get: (url: string) => request(server).get(url).set('Cookie', cookies),
    post: (url: string, body: object = {}) =>
      request(server).post(url).set('Cookie', cookies).send(body),
    put: (url: string, body: object = {}) =>
      request(server).put(url).set('Cookie', cookies).send(body),
  });

  beforeAll(async () => {
    ctx = await createTestApp();
    server = ctx.app.getHttpServer();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  beforeEach(async () => {
    await resetDatabase(ctx.db);
    await seedSiteContent(ctx.db);
    ctx.mailer.sent.length = 0;
    await createUser(ctx.db, Role.ADMIN, 'admin@example.com');
    admin = await loginAsAdmin(server, ctx.mailer);
    ctx.mailer.sent.length = 0;
  });

  describe('public forms', () => {
    it('stores a contact message and alerts every active admin, not the sender', async () => {
      await createUser(ctx.db, Role.ADMIN, 'second@example.com');
      await request(server).post('/api/contact-messages').send(CONTACT).expect(201);
      const rows = await ctx.db.query(`SELECT * FROM inbox_messages`);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        kind: 'CONTACT',
        status: 'NEW',
        email: 'sender@example.com',
        subject: 'Weekend classes?',
      });
      expect(ctx.mailer.sent.map((mail) => mail.to).sort()).toEqual([
        'admin@example.com',
        'second@example.com',
      ]);
      expect(ctx.mailer.sent[0]!.message.subject).toBe('New message: Weekend classes?');
      expect(ctx.mailer.sent[0]!.message.text).toContain(`/admin/inbox?id=${rows[0].id}`);
    });

    it('stores a service request', async () => {
      await request(server).post('/api/service-requests').send(SERVICE).expect(201);
      const [row] = await ctx.db.query(`SELECT * FROM inbox_messages`);
      expect(row).toMatchObject({
        kind: 'SERVICE_REQUEST',
        organisation: 'Test Café',
        service_slug: 'website-app-creation',
        budget: 800000,
        message: 'A menu website with reservations.',
      });
      expect(ctx.mailer.sent[0]!.message.subject).toBe(
        'New service request: Website & App Creation',
      );
    });

    it('keeps the message when the alert email fails', async () => {
      const send = jest.spyOn(ctx.mailer, 'send').mockRejectedValueOnce(new Error('SMTP down'));
      await request(server).post('/api/contact-messages').send(CONTACT).expect(201);
      expect(await ctx.db.query(`SELECT id FROM inbox_messages`)).toHaveLength(1);
      send.mockRestore();
    });

    it('refuses invalid input and a missing consent', async () => {
      await request(server)
        .post('/api/contact-messages')
        .send({ ...CONTACT, consent: false })
        .expect(400);
      await request(server)
        .post('/api/service-requests')
        .send({ ...SERVICE, serviceSlug: '<script>' })
        .expect(400);
      await request(server)
        .post('/api/service-requests')
        .send({ ...SERVICE, serviceSlug: 'not-a-service' })
        .expect(400);
      await ctx.db.query(`UPDATE services SET visible = false WHERE slug = 'website-app-creation'`);
      await request(server).post('/api/service-requests').send(SERVICE).expect(400);
      expect(await ctx.db.query(`SELECT id FROM inbox_messages`)).toHaveLength(0);
    });
  });

  describe('admin inbox', () => {
    const ID = '00000000-0000-4000-8000-000000000000';
    const endpoints: [string, string][] = [
      ['get', '/api/admin/inbox'],
      ['get', '/api/admin/inbox/counts'],
      ['get', '/api/admin/inbox/export'],
      ['get', `/api/admin/inbox/${ID}`],
      ['put', `/api/admin/inbox/${ID}/status`],
      ['post', `/api/admin/inbox/${ID}/notes`],
    ];

    it.each(endpoints)('%s %s needs a signed-in admin', async (method, url) => {
      const call = (r: unknown) => (r as Record<string, (u: string) => request.Test>)[method]!(url);
      await call(request(server)).expect(401);
      await createUser(ctx.db, Role.EMPLOYER, 'hr@example.com');
      const login = await request(server)
        .post('/api/auth/login/employer')
        .send({ email: 'hr@example.com', password: PASSWORD })
        .expect(200);
      await call(request(server))
        .set('Cookie', cookiesFrom(login.headers['set-cookie']))
        .expect(403);
    });

    it('lists by kind with counts, filters and searches', async () => {
      await request(server).post('/api/contact-messages').send(CONTACT).expect(201);
      await request(server)
        .post('/api/contact-messages')
        .send({ ...CONTACT, fullName: 'Other Person', subject: 'Certificates' })
        .expect(201);
      await request(server).post('/api/service-requests').send(SERVICE).expect(201);

      const all = await as(admin).get('/api/admin/inbox').expect(200);
      expect(all.body.total).toBe(2);
      expect(all.body.items[0].preview).toBe('Hello team, Do you run Saturday classes?');
      expect(all.body.counts).toEqual({
        CONTACT: { NEW: 2, IN_PROGRESS: 0, CLOSED: 0 },
        SERVICE_REQUEST: { NEW: 1, IN_PROGRESS: 0, CLOSED: 0 },
      });

      const services = await as(admin).get('/api/admin/inbox?kind=SERVICE_REQUEST').expect(200);
      expect(services.body.items.map((i: { fullName: string }) => i.fullName)).toEqual([
        'Test Client',
      ]);
      const search = await as(admin).get('/api/admin/inbox?q=certif').expect(200);
      expect(search.body.items.map((i: { fullName: string }) => i.fullName)).toEqual([
        'Other Person',
      ]);
      const closed = await as(admin).get('/api/admin/inbox?status=CLOSED').expect(200);
      expect(closed.body.total).toBe(0);
    });

    it('changes status and adds notes, with activity and audit', async () => {
      await request(server).post('/api/contact-messages').send(CONTACT).expect(201);
      const [{ id }] = await ctx.db.query(`SELECT id FROM inbox_messages`);

      const noted = await as(admin)
        .post(`/api/admin/inbox/${id}/notes`, { body: '  Called back.  ' })
        .expect(201);
      expect(noted.body.item.status).toBe(InboxStatus.IN_PROGRESS);
      expect(noted.body.item.notes).toEqual([
        expect.objectContaining({ body: 'Called back.', author: 'admin' }),
      ]);

      const closed = await as(admin)
        .put(`/api/admin/inbox/${id}/status`, { status: 'CLOSED' })
        .expect(200);
      expect(closed.body.item.status).toBe('CLOSED');
      expect(closed.body.item.activity.map((a: { action: string }) => a.action)).toEqual([
        'inbox.status',
        'inbox.note',
        'inbox.received',
      ]);
      const audits = await ctx.db.query(
        `SELECT action FROM audit_logs WHERE entity = 'inbox_message' ORDER BY created_at`,
      );
      expect(audits).toHaveLength(2);

      await as(admin).post(`/api/admin/inbox/${id}/notes`, { body: '   ' }).expect(400);
      await as(admin).put(`/api/admin/inbox/${id}/status`, { status: 'DONE' }).expect(400);
      await as(admin).get(`/api/admin/inbox/${ID}`).expect(404);
    });

    it('exports CSV per kind, safe for spreadsheets', async () => {
      await request(server)
        .post('/api/contact-messages')
        .send({ ...CONTACT, subject: '=HYPERLINK("x")' })
        .expect(201);
      const csv = await as(admin).get('/api/admin/inbox/export?kind=CONTACT').expect(200);
      expect(csv.headers['content-type']).toContain('text/csv');
      const lines = csv.text.replace(/^\uFEFF/, '').split('\r\n');
      expect(lines[0]).toBe('Received,Status,Name,Email,Phone,Subject,Message');
      expect(lines[1]).toContain(`"'=HYPERLINK(""x"")"`);
    });
  });
});
