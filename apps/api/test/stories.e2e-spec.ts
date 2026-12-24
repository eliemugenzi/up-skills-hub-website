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

const STORY = {
  type: 'TESTIMONIAL',
  name: 'Grace Uwimana',
  program: 'Frontend Development',
  currentRole: 'Frontend Developer',
  cohort: 'Cohort 2026',
  tag: '',
  quote: 'I built my first client site here.',
  featured: true,
  visible: true,
  consent: true,
};

const PROJECT = {
  title: 'Farmers market app',
  description: 'Orders for local farmers.',
  technologies: ['React', '', 'Node.js'],
  trainees: ['Grace Uwimana', 'Eric M'],
  liveUrl: 'market.example.rw',
  visible: true,
};

describe('AD12 success stories (e2e, FR-ADM-08, FR-STR-01–03)', () => {
  let ctx: TestApp;
  let server: App;
  let admin: string;

  const audits = async (action: string) =>
    (await ctx.db.query(`SELECT count(*)::int AS n FROM audit_logs WHERE action = $1`, [action]))[0]
      .n as number;
  const form = (url: string, data: object, method: 'post' | 'put' = 'post') =>
    request(server)[method](url).set('Cookie', admin).field('data', JSON.stringify(data));
  const json = (method: 'put' | 'post' | 'delete', url: string, body: object = {}) =>
    request(server)[method](url).set('Cookie', admin).send(body);
  const publicStories = async () => (await request(server).get('/api/stories').expect(200)).body;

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
      ['get', '/api/admin/stories'],
      ['post', '/api/admin/stories'],
      ['put', '/api/admin/stories/leadership'],
      ['put', `/api/admin/stories/${ID}`],
      ['put', `/api/admin/stories/${ID}/visibility`],
      ['post', `/api/admin/stories/${ID}/move`],
      ['delete', `/api/admin/stories/${ID}`],
      ['post', '/api/admin/projects'],
      ['put', `/api/admin/projects/${ID}`],
      ['put', `/api/admin/projects/${ID}/visibility`],
      ['post', `/api/admin/projects/${ID}/move`],
      ['delete', `/api/admin/projects/${ID}`],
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

  it('starts empty, with no CEO message', async () => {
    expect(await publicStories()).toEqual({ testimonials: [], projects: [], leadership: null });
  });

  describe('stories', () => {
    it('publishes a story with consent, records who gave it, and shows it publicly', async () => {
      const created = await form('/api/admin/stories', STORY)
        .attach('photo', PNG, { filename: 'grace.png', contentType: 'image/png' })
        .attach('image', PNG, { filename: 'graphic.png', contentType: 'image/png' })
        .expect(201);
      const story = created.body.story;
      expect(story).toMatchObject({
        course: 'Frontend Development',
        tag: null,
        visible: true,
        featured: true,
        consentBy: expect.any(String),
      });
      expect(story.photoUrl).toMatch(/^\/api\/content\/files\/stories\//);
      expect(story.imageUrl).toMatch(/^\/api\/content\/files\/stories\//);

      const live = await publicStories();
      expect(live.testimonials).toHaveLength(1);
      expect(live.testimonials[0]).not.toHaveProperty('consentAt');
      expect(live.testimonials[0]).not.toHaveProperty('visible');
      expect(await audits('story.create')).toBe(1);
    });

    it('needs consent to publish or show a story', async () => {
      const refused = await form('/api/admin/stories', { ...STORY, consent: false }).expect(400);
      expect(JSON.stringify(refused.body.details)).toContain('consent');

      const hidden = (
        await form('/api/admin/stories', { ...STORY, consent: false, visible: false }).expect(201)
      ).body.story;
      expect(hidden.consentAt).toBeNull();
      await json('put', `/api/admin/stories/${hidden.id}/visibility`, { visible: true }).expect(
        400,
      );
      expect((await publicStories()).testimonials).toHaveLength(0);

      // Withdrawing consent while editing hides it; giving it again restamps it.
      const edited = await form(`/api/admin/stories/${hidden.id}`, STORY, 'put').expect(200);
      expect(edited.body.story.consentAt).toEqual(expect.any(String));
      expect((await publicStories()).testimonials).toHaveLength(1);
    });

    it('orders testimonials and internship stories within their own list', async () => {
      const a = (await form('/api/admin/stories', STORY).expect(201)).body.story;
      const intern = (
        await form('/api/admin/stories', { ...STORY, type: 'INTERNSHIP', name: 'Intern' }).expect(
          201,
        )
      ).body.story;
      const b = (await form('/api/admin/stories', { ...STORY, name: 'Eric' }).expect(201)).body
        .story;
      expect([a.sortOrder, intern.sortOrder, b.sortOrder]).toEqual([1, 1, 2]);

      const moved = await json('post', `/api/admin/stories/${b.id}/move`, {
        direction: 'UP',
      }).expect(200);
      const testimonials = moved.body.testimonials.filter(
        (s: { type: string }) => s.type === 'TESTIMONIAL',
      );
      expect(testimonials.map((s: { id: string }) => s.id)).toEqual([b.id, a.id]);

      await json('delete', `/api/admin/stories/${a.id}`).expect(200);
      await json('delete', `/api/admin/stories/${a.id}`).expect(404);
      expect(await audits('story.delete')).toBe(1);
    });

    it('checks fields and images', async () => {
      await form('/api/admin/stories', { ...STORY, quote: 'a'.repeat(301) }).expect(400);
      await form('/api/admin/stories', STORY)
        .attach('photo', SVG, { filename: 'x.png', contentType: 'image/png' })
        .expect(400);
    });
  });

  describe('projects', () => {
    it('adds, edits, hides, moves and deletes a project', async () => {
      const created = await form('/api/admin/projects', PROJECT)
        .attach('image', PNG, { filename: 'shot.png', contentType: 'image/png' })
        .expect(201);
      const project = created.body.project;
      expect(project).toMatchObject({
        technologies: ['React', 'Node.js'],
        liveUrl: 'https://market.example.rw',
        trainees: [
          { name: 'Grace Uwimana', profileSlug: null },
          { name: 'Eric M', profileSlug: null },
        ],
      });

      const second = (await form('/api/admin/projects', { ...PROJECT, title: 'Invoices' })).body
        .project;
      const edited = await form(
        `/api/admin/projects/${project.id}`,
        { ...PROJECT, liveUrl: '' },
        'put',
      ).expect(200);
      expect(edited.body.project).toMatchObject({ liveUrl: null, imageUrl: project.imageUrl });

      await json('put', `/api/admin/projects/${project.id}/visibility`, { visible: false }).expect(
        200,
      );
      expect((await publicStories()).projects.map((p: { id: string }) => p.id)).toEqual([
        second.id,
      ]);

      const moved = await json('post', `/api/admin/projects/${second.id}/move`, {
        direction: 'UP',
      }).expect(200);
      expect(moved.body.projects[0].id).toBe(second.id);

      await json('delete', `/api/admin/projects/${project.id}`).expect(200);
      expect(await audits('project.delete')).toBe(1);
      await form('/api/admin/projects', { ...PROJECT, trainees: [''] }).expect(400);
    });
  });

  describe('CEO message', () => {
    it('stays off the site until it is complete and shown', async () => {
      await form(
        '/api/admin/stories/leadership',
        { name: '', role: '', quote: '', visible: true },
        'put',
      ).expect(400);

      const saved = await form(
        '/api/admin/stories/leadership',
        { name: 'Clarisse U', role: 'Founder & CEO', quote: 'We build.', visible: true },
        'put',
      )
        .attach('photo', PNG, { filename: 'ceo.png', contentType: 'image/png' })
        .expect(200);
      expect(saved.body.leadership.photoUrl).toMatch(/^\/api\/content\/files\/stories\//);
      expect(saved.body.leadershipPublished.by).toEqual(expect.any(String));

      expect((await publicStories()).leadership).toMatchObject({
        name: 'Clarisse U',
        quote: 'We build.',
      });

      // Saving without a new photo keeps the current one.
      const hidden = await form(
        '/api/admin/stories/leadership',
        { name: 'Clarisse U', role: 'Founder & CEO', quote: 'We build.', visible: false },
        'put',
      ).expect(200);
      expect(hidden.body.leadership.photoUrl).toBe(saved.body.leadership.photoUrl);
      expect((await publicStories()).leadership).toBeNull();
      expect(await audits('leadership.update')).toBe(2);
    });
  });
});
