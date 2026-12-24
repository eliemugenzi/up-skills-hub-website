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

const HERO = {
  overline: 'IT, Business & AI',
  headline: 'From Practical Skills Training to Real Job Opportunities',
  highlight: 'Real Job Opportunities',
  subtext: 'Hands-on programs in Remera or online.',
  imageAlt: 'Two trainees at a laptop',
};

const CONTACT = {
  address: 'KG 173 Street, Remera',
  area: 'Remera, Kigali',
  email: 'hello@example.rw',
  phone: '+250 781 796 283',
  whatsapp: '',
  openingHours: 'Mon – Sat: 08:00 – 18:00',
  mapQuery: 'KG 173 Street, Kigali',
};

describe('AD9 site content (e2e, FR-ADM-08, FR-ABT-01)', () => {
  let ctx: TestApp;
  let server: App;
  let admin: string;

  const audits = async (action: string) =>
    (await ctx.db.query(`SELECT count(*)::int AS n FROM audit_logs WHERE action = $1`, [action]))[0]
      .n as number;
  const put = (url: string, body: object) =>
    request(server).put(url).set('Cookie', admin).send(body);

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

  describe('access', () => {
    const ID = '00000000-0000-4000-8000-000000000000';
    const endpoints: [string, string][] = [
      ['get', '/api/admin/site-content'],
      ['put', '/api/admin/site-content/hero'],
      ['put', '/api/admin/site-content/stats'],
      ['put', '/api/admin/site-content/intro'],
      ['put', '/api/admin/site-content/about'],
      ['put', '/api/admin/site-content/approach'],
      ['put', '/api/admin/site-content/contact'],
      ['put', '/api/admin/site-content/social'],
      ['put', '/api/admin/site-content/HERO/image'],
      ['post', '/api/admin/team'],
      ['put', `/api/admin/team/${ID}`],
      ['put', `/api/admin/team/${ID}/visibility`],
      ['post', `/api/admin/team/${ID}/move`],
      ['delete', `/api/admin/team/${ID}`],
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

  it('serves the starting content publicly, with no team yet', async () => {
    const res = await request(server).get('/api/site-content').expect(200);
    expect(res.body.content.hero.highlight).toBe('Real Job Opportunities');
    expect(res.body.content.achievements).toHaveLength(4);
    expect(res.body.content.about.approach.length).toBeGreaterThanOrEqual(3);
    expect(res.body.content.team).toEqual([]);
    // The Internship texts are edited in AD5 and served with the rest of the site.
    expect(res.body.content.internship.steps.length).toBeGreaterThan(0);

    const adminView = await request(server)
      .get('/api/admin/site-content')
      .set('Cookie', admin)
      .expect(200);
    expect(adminView.body.published.HERO).toEqual({ at: null, by: null });
    expect(adminView.body.content).not.toHaveProperty('internship');
  });

  it('publishes a section at once, keeps its image and records who did it', async () => {
    const before = (await request(server).get('/api/site-content')).body.content.hero;
    const done = await put('/api/admin/site-content/hero', HERO).expect(200);
    expect(done.body.content.hero).toMatchObject({ ...HERO, imageUrl: before.imageUrl });
    expect(done.body.published.HERO.at).toEqual(expect.any(String));
    expect(done.body.published.HERO.by).toEqual(expect.any(String));

    const live = await request(server).get('/api/site-content').expect(200);
    expect(live.body.content.hero.headline).toBe(HERO.headline);
    expect(await audits('site.update')).toBe(1);
  });

  it('refuses invalid sections with field errors', async () => {
    const res = await put('/api/admin/site-content/hero', {
      ...HERO,
      highlight: 'real jobs',
    }).expect(400);
    expect(JSON.stringify(res.body.details)).toContain('highlight');
    await put('/api/admin/site-content/contact', { ...CONTACT, email: 'nope' }).expect(400);
    await put('/api/admin/site-content/stats', { achievements: [] }).expect(400);
  });

  it('stores contact, stats and social links in the public shape', async () => {
    await put('/api/admin/site-content/contact', CONTACT).expect(200);
    const stat = { icon: 'users', value: '700+', label: 'Trainees', description: '' };
    await put('/api/admin/site-content/stats', {
      achievements: [stat, stat, stat, { ...stat, description: 'Across programs' }],
    }).expect(200);
    await put('/api/admin/site-content/social', {
      links: {
        LINKEDIN: 'linkedin.com/company/up-skills-hub',
        INSTAGRAM: '',
        YOUTUBE: '',
        FACEBOOK: '',
        X: '',
      },
    }).expect(200);

    const { content } = (await request(server).get('/api/site-content').expect(200)).body;
    expect(content.contact.whatsapp).toBeNull();
    expect(content.achievements[0]).not.toHaveProperty('description');
    expect(content.achievements[3].description).toBe('Across programs');
    expect(content.social).toEqual([
      { network: 'LINKEDIN', url: 'https://linkedin.com/company/up-skills-hub' },
    ]);
  });

  it('replaces the hero image with a checked upload', async () => {
    const done = await request(server)
      .put('/api/admin/site-content/HERO/image')
      .set('Cookie', admin)
      .attach('image', PNG, { filename: 'hero.png', contentType: 'image/png' })
      .expect(200);
    const url: string = done.body.content.hero.imageUrl;
    expect(url).toMatch(/^\/api\/content\/files\/site\/[0-9a-f-]{36}\.png$/);
    await request(server).get(url).expect(200);

    await request(server)
      .put('/api/admin/site-content/HERO/image')
      .set('Cookie', admin)
      .attach('image', SVG, { filename: 'hero.png', contentType: 'image/png' })
      .expect(400);
    await request(server)
      .put('/api/admin/site-content/CONTACT/image')
      .set('Cookie', admin)
      .attach('image', PNG, { filename: 'x.png', contentType: 'image/png' })
      .expect(400);
  });

  describe('team', () => {
    const form = (data: object) => JSON.stringify(data);
    const add = (name: string) =>
      request(server)
        .post('/api/admin/team')
        .set('Cookie', admin)
        .field('data', form({ name, role: 'Mentor', linkedinUrl: '', visible: true }));

    it('adds people at the end, edits, hides, moves and deletes them', async () => {
      const first = (await add('Grace Uwimana').expect(201)).body.member;
      expect(first).toMatchObject({ photoUrl: null, linkedinUrl: null, sortOrder: 1 });

      const second = (
        await request(server)
          .post('/api/admin/team')
          .set('Cookie', admin)
          .field(
            'data',
            form({ name: 'David M', role: 'Mentor', linkedinUrl: 'in/david-m', visible: true }),
          )
          .attach('photo', PNG, { filename: 'david.png', contentType: 'image/png' })
          .expect(201)
      ).body.member;
      expect(second.linkedinUrl).toBe('https://www.linkedin.com/in/david-m');
      expect(second.photoUrl).toMatch(/^\/api\/content\/files\/team\//);

      const edited = await request(server)
        .put(`/api/admin/team/${second.id}`)
        .set('Cookie', admin)
        .field(
          'data',
          form({ name: 'David Mugisha', role: 'Lead', linkedinUrl: '', visible: true }),
        )
        .expect(200);
      expect(edited.body.member).toMatchObject({
        name: 'David Mugisha',
        photoUrl: second.photoUrl,
        linkedinUrl: null,
      });

      const movedRes = await request(server)
        .post(`/api/admin/team/${second.id}/move`)
        .set('Cookie', admin)
        .send({ direction: 'UP' })
        .expect(200);
      expect(movedRes.body.team.map((m: { id: string }) => m.id)).toEqual([second.id, first.id]);

      await put(`/api/admin/team/${first.id}/visibility`, { visible: false }).expect(200);
      const live = (await request(server).get('/api/site-content')).body.content.team;
      expect(live.map((m: { name: string }) => m.name)).toEqual(['David Mugisha']);
      expect(live[0]).not.toHaveProperty('visible');

      const adminView = await request(server)
        .get('/api/admin/site-content')
        .set('Cookie', admin)
        .expect(200);
      expect(adminView.body.team).toHaveLength(2);
      expect(adminView.body.teamPublished.by).toEqual(expect.any(String));

      await request(server).delete(`/api/admin/team/${first.id}`).set('Cookie', admin).expect(200);
      await request(server).delete(`/api/admin/team/${first.id}`).set('Cookie', admin).expect(404);
      expect(await audits('team.create')).toBe(2);
      expect(await audits('team.delete')).toBe(1);
    });

    it('checks the fields, the LinkedIn address and the photo', async () => {
      await request(server)
        .post('/api/admin/team')
        .set('Cookie', admin)
        .field('data', form({ name: '', role: 'Mentor', linkedinUrl: '', visible: true }))
        .expect(400);
      await request(server)
        .post('/api/admin/team')
        .set('Cookie', admin)
        .field(
          'data',
          form({ name: 'A', role: 'B', linkedinUrl: 'https://evil.example/x', visible: true }),
        )
        .expect(400);
      await add('A')
        .attach('photo', SVG, { filename: 'a.png', contentType: 'image/png' })
        .expect(400);
    });
  });
});
