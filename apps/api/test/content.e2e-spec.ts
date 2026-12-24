import { Role } from '@up-skills-hub/shared';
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

const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(64),
]);
const SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');

const SERVICE_EDIT = {
  name: 'IT Support & Networking',
  icon: 'wrench',
  summary: 'Networks and devices.',
  description: 'We keep offices running.',
  benefits: ['Wi-Fi setup', '', 'Backups'],
};

describe('AD13 services and partners (e2e, FR-SRV-01, FR-ADM-08)', () => {
  let ctx: TestApp;
  let server: App;
  let admin: string;

  const as = (cookies: string) => ({
    get: (url: string) => request(server).get(url).set('Cookie', cookies),
    post: (url: string, body: object = {}) =>
      request(server).post(url).set('Cookie', cookies).send(body),
    put: (url: string, body: object = {}) =>
      request(server).put(url).set('Cookie', cookies).send(body),
    delete: (url: string) => request(server).delete(url).set('Cookie', cookies),
  });
  const audits = async (action: string) =>
    (await ctx.db.query(`SELECT count(*)::int AS n FROM audit_logs WHERE action = $1`, [action]))[0]
      .n as number;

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
    await createUser(ctx.db, Role.ADMIN, 'admin@example.com');
    admin = await loginAsAdmin(server, ctx.mailer);
  });

  describe('public', () => {
    it('lists the visible services and partners in order, without admin fields', async () => {
      await ctx.db.query(`UPDATE services SET visible = false WHERE slug = 'branding-design'`);
      const services = await request(server).get('/api/services').expect(200);
      expect(services.body.services.map((s: { slug: string }) => s.slug)).toEqual([
        'training',
        'academic-internship',
        'website-app-creation',
        'it-support',
        'digital-marketing',
      ]);
      expect(services.body.services[0]).not.toHaveProperty('visible');

      const partners = await request(server).get('/api/partners').expect(200);
      expect(partners.body.partners).toHaveLength(11);
      expect(partners.body.partners[0]).toMatchObject({
        name: 'Tsinda Media',
        logoUrl: '/partners/tsinda-media.png',
      });
    });

    it('serves only uploaded content images', async () => {
      await request(server).get('/api/content/files/services/../registrations').expect(404);
      await request(server).get('/api/content/files/registrations/x.pdf').expect(404);
      await request(server)
        .get('/api/content/files/partners/00000000-0000-4000-8000-000000000000.png')
        .expect(404);
    });
  });

  describe('access', () => {
    const ID = '00000000-0000-4000-8000-000000000000';
    const endpoints: [string, string][] = [
      ['get', '/api/admin/services'],
      ['put', '/api/admin/services/it-support'],
      ['put', '/api/admin/services/it-support/visibility'],
      ['post', '/api/admin/services/it-support/move'],
      ['put', '/api/admin/services/it-support/image'],
      ['get', '/api/admin/partners'],
      ['post', '/api/admin/partners'],
      ['put', `/api/admin/partners/${ID}`],
      ['put', `/api/admin/partners/${ID}/visibility`],
      ['post', `/api/admin/partners/${ID}/move`],
      ['delete', `/api/admin/partners/${ID}`],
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
  });

  describe('services', () => {
    it('lists all six with this month’s request counts', async () => {
      await request(server)
        .post('/api/service-requests')
        .send({
          fullName: 'Test Client',
          phone: '0788654321',
          email: 'client@example.com',
          serviceSlug: 'it-support',
          description: 'Wi-Fi.',
          consent: true,
        })
        .expect(201);
      const list = await as(admin).get('/api/admin/services').expect(200);
      expect(list.body.services).toHaveLength(6);
      const it = list.body.services.find((s: { slug: string }) => s.slug === 'it-support');
      expect(it).toMatchObject({ visible: true, requestsThisMonth: 1 });
    });

    it('edits, hides and reorders, with an audit line each', async () => {
      const edited = await as(admin)
        .put('/api/admin/services/it-support', SERVICE_EDIT)
        .expect(200);
      expect(edited.body.service).toMatchObject({
        name: 'IT Support & Networking',
        benefits: ['Wi-Fi setup', 'Backups'],
      });
      await as(admin)
        .put('/api/admin/services/it-support', { ...SERVICE_EDIT, icon: 'skull' })
        .expect(400);
      await as(admin).put('/api/admin/services/no-such', SERVICE_EDIT).expect(404);

      const hidden = await as(admin)
        .put('/api/admin/services/it-support/visibility', { visible: false })
        .expect(200);
      expect(hidden.body.service.visible).toBe(false);

      const moved = await as(admin)
        .post('/api/admin/services/it-support/move', { direction: 'UP' })
        .expect(200);
      expect(moved.body.services.map((s: { slug: string }) => s.slug).slice(2, 4)).toEqual([
        'it-support',
        'website-app-creation',
      ]);
      const top = await as(admin)
        .post('/api/admin/services/training/move', { direction: 'UP' })
        .expect(200);
      expect(top.body.services[0].slug).toBe('training');

      expect(await audits('service.update')).toBe(1);
      expect(await audits('service.hide')).toBe(1);
      expect(await audits('service.move')).toBe(2);
    });

    it('replaces the image with a checked upload served publicly', async () => {
      const done = await request(server)
        .put('/api/admin/services/it-support/image')
        .set('Cookie', admin)
        .attach('image', PNG, { filename: 'photo.png', contentType: 'image/png' })
        .expect(200);
      const url: string = done.body.service.imageUrl;
      expect(url).toMatch(/^\/api\/content\/files\/services\/[0-9a-f-]{36}\.png$/);
      const file = await request(server).get(url).expect(200);
      expect(file.headers['content-type']).toBe('image/png');
      expect(file.headers['cache-control']).toContain('immutable');

      await request(server)
        .put('/api/admin/services/it-support/image')
        .set('Cookie', admin)
        .attach('image', SVG, { filename: 'logo.png', contentType: 'image/png' })
        .expect(400);
    });
  });

  describe('partners', () => {
    const form = (data: object) => JSON.stringify(data);

    it('adds a partner at the end, edits, hides, moves and deletes it', async () => {
      const created = await request(server)
        .post('/api/admin/partners')
        .set('Cookie', admin)
        .field('data', form({ name: 'Imena Ltd', websiteUrl: 'imena.rw', visible: true }))
        .attach('logo', PNG, { filename: 'imena.png', contentType: 'image/png' })
        .expect(201);
      const partner = created.body.partner;
      expect(partner).toMatchObject({
        name: 'Imena Ltd',
        websiteUrl: 'https://imena.rw',
        visible: true,
        sortOrder: 12,
      });

      const edited = await request(server)
        .put(`/api/admin/partners/${partner.id}`)
        .set('Cookie', admin)
        .field('data', form({ name: 'Imena', websiteUrl: '', visible: true }))
        .expect(200);
      expect(edited.body.partner).toMatchObject({
        name: 'Imena',
        websiteUrl: null,
        logoUrl: partner.logoUrl,
      });

      await as(admin)
        .put(`/api/admin/partners/${partner.id}/visibility`, { visible: false })
        .expect(200);
      const publicList = await request(server).get('/api/partners').expect(200);
      expect(publicList.body.partners.map((p: { id: string }) => p.id)).not.toContain(partner.id);

      const moved = await as(admin)
        .post(`/api/admin/partners/${partner.id}/move`, { direction: 'UP' })
        .expect(200);
      expect(moved.body.partners.at(-2).id).toBe(partner.id);

      await as(admin).delete(`/api/admin/partners/${partner.id}`).expect(200);
      await as(admin).delete(`/api/admin/partners/${partner.id}`).expect(404);
      expect(await audits('partner.create')).toBe(1);
      expect(await audits('partner.delete')).toBe(1);
    });

    it('needs a PNG, JPG or WebP logo and valid fields', async () => {
      await request(server)
        .post('/api/admin/partners')
        .set('Cookie', admin)
        .field('data', form({ name: 'No Logo', websiteUrl: '', visible: true }))
        .expect(400);
      await request(server)
        .post('/api/admin/partners')
        .set('Cookie', admin)
        .field('data', form({ name: 'Svg Co', websiteUrl: '', visible: true }))
        .attach('logo', SVG, { filename: 'logo.svg', contentType: 'image/svg+xml' })
        .expect(400);
      await request(server)
        .post('/api/admin/partners')
        .set('Cookie', admin)
        .field('data', form({ name: '', websiteUrl: 'javascript:alert(1)', visible: true }))
        .attach('logo', PNG, { filename: 'x.png', contentType: 'image/png' })
        .expect(400);
      expect((await ctx.db.query(`SELECT count(*)::int AS n FROM partners`))[0].n).toBe(11);
    });
  });
});
