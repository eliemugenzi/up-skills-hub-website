import { Role } from '@up-skills-hub/shared';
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

/** The smallest valid PNG: enough for the byte check. */
const PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a4c40000000049454e44ae426082',
  'hex',
);

describe('Trainee profiles and skills (e2e, T6, T2, AD9 skills)', () => {
  let ctx: TestApp;
  let server: App;
  let admin: string;
  let trainee: string;

  const login = async (memberId: string) =>
    cookiesFrom(
      (
        await request(server)
          .post('/api/auth/login/trainee')
          .send({ memberId, password: PASSWORD })
          .expect(200)
      ).headers['set-cookie'],
    );
  const skillIds = async (...names: string[]) => {
    const { body } = await request(server).get('/api/skills').expect(200);
    const all = body.skills as { id: string; name: string }[];
    return names.map((name) => all.find((skill) => skill.name === name)!.id);
  };
  const profileBody = (overrides: Record<string, unknown> = {}) => ({
    headline: 'Frontend developer',
    bio: 'I build accessible web apps.',
    district: 'GASABO',
    showPublicly: false,
    ...overrides,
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
    // Skills added or merged by a test go; the starter list stays.
    await ctx.db.query(`DELETE FROM skills WHERE name LIKE 'E2E %'`);
    ctx.mailer.sent.length = 0;
    await createUser(ctx.db, Role.ADMIN, 'admin@example.com');
    admin = await loginAsAdmin(server, ctx.mailer);
    await createTrainee(ctx.db);
    trainee = await login('USH-2026-0001');
  });

  describe('access', () => {
    it('the profile is for signed-in trainees only', async () => {
      await request(server).get('/api/trainee/profile').expect(401);
      await request(server).get('/api/trainee/profile').set('Cookie', admin).expect(403);
      await request(server).put('/api/trainee/profile/skills').send({ skills: [] }).expect(401);
    });

    it('the skills list is public, its admin side is for admins', async () => {
      const { body } = await request(server).get('/api/skills').expect(200);
      expect(body.skills.length).toBeGreaterThan(50);
      await request(server).get('/api/admin/skills').expect(401);
      await request(server).get('/api/admin/skills').set('Cookie', trainee).expect(403);
      await request(server)
        .post('/api/admin/skills')
        .set('Cookie', trainee)
        .send({ name: 'E2E Nope', category: 'AI_DATA' })
        .expect(403);
    });
  });

  describe('my profile (T6)', () => {
    it('starts empty, with the name and member ID managed by Up Skills Hub', async () => {
      const { body } = await request(server)
        .get('/api/trainee/profile')
        .set('Cookie', trainee)
        .expect(200);
      expect(body.profile).toMatchObject({
        memberId: 'USH-2026-0001',
        fullName: 'Test Trainee',
        strength: 0,
        canPublish: false,
        isPublic: false,
        slug: null,
      });
    });

    it('ignores a name sent with the profile', async () => {
      const { body } = await request(server)
        .put('/api/trainee/profile')
        .set('Cookie', trainee)
        .send({ ...profileBody(), fullName: 'Someone Else' })
        .expect(200);
      expect(body.profile.fullName).toBe('Test Trainee');
      expect(body.profile.headline).toBe('Frontend developer');
    });

    it('validates the fields', async () => {
      await request(server)
        .put('/api/trainee/profile')
        .set('Cookie', trainee)
        .send(profileBody({ bio: 'x'.repeat(501) }))
        .expect(400);
      await request(server)
        .put('/api/trainee/profile')
        .set('Cookie', trainee)
        .send(profileBody({ district: 'NAIROBI' }))
        .expect(400);
    });

    it('goes public only with a photo, a bio, a skill and the switch on (FR-TAL-03)', async () => {
      let res = await request(server)
        .put('/api/trainee/profile')
        .set('Cookie', trainee)
        .send(profileBody({ showPublicly: true }))
        .expect(200);
      expect(res.body.profile).toMatchObject({ isPublic: false, slug: null });

      await request(server)
        .put('/api/trainee/profile/photo')
        .set('Cookie', trainee)
        .attach('photo', PNG, 'me.png')
        .expect(200);
      const [react] = await skillIds('React');
      res = await request(server)
        .put('/api/trainee/profile/skills')
        .set('Cookie', trainee)
        .send({ skills: [{ skillId: react, level: 'ADVANCED' }] })
        .expect(200);
      expect(res.body.profile).toMatchObject({ isPublic: true, slug: 'test-trainee' });
      expect(res.body.profile.skills).toEqual([
        expect.objectContaining({ name: 'React', level: 'ADVANCED' }),
      ]);
    });

    it('keeps the slug once given, and picks a free one for the same name', async () => {
      await createTrainee(ctx.db, { memberId: 'USH-2026-0002', email: 'two@example.com' });
      const other = await login('USH-2026-0002');
      const [react] = await skillIds('React');
      for (const cookie of [trainee, other]) {
        await request(server)
          .put('/api/trainee/profile/photo')
          .set('Cookie', cookie)
          .attach('photo', PNG, 'me.png');
        await request(server)
          .put('/api/trainee/profile/skills')
          .set('Cookie', cookie)
          .send({ skills: [{ skillId: react, level: 'BEGINNER' }] });
        await request(server)
          .put('/api/trainee/profile')
          .set('Cookie', cookie)
          .send(profileBody({ showPublicly: true }));
      }
      const mine = await request(server).get('/api/trainee/profile').set('Cookie', trainee);
      const theirs = await request(server).get('/api/trainee/profile').set('Cookie', other);
      expect(mine.body.profile.slug).toBe('test-trainee');
      expect(theirs.body.profile.slug).toBe('test-trainee-2');

      await request(server)
        .put('/api/trainee/profile')
        .set('Cookie', trainee)
        .send(profileBody({ showPublicly: false }))
        .expect(200);
      const hidden = await request(server).get('/api/trainee/profile').set('Cookie', trainee);
      expect(hidden.body.profile).toMatchObject({ isPublic: false, slug: 'test-trainee' });
    });

    it('refuses files that are not images, whatever their name', async () => {
      await request(server)
        .put('/api/trainee/profile/photo')
        .set('Cookie', trainee)
        .attach('photo', Buffer.from('<svg onload="alert(1)"/>'), 'me.png')
        .expect(400);
    });

    it('serves the photo only to its owner', async () => {
      const { body } = await request(server)
        .put('/api/trainee/profile/photo')
        .set('Cookie', trainee)
        .attach('photo', PNG, 'me.png')
        .expect(200);
      const url = body.profile.photoUrl as string;
      expect(url).toMatch(/^\/api\/trainee\/profile\/files\/[0-9a-f-]{36}\.png$/);
      const file = await request(server).get(url).set('Cookie', trainee).expect(200);
      expect(file.headers['content-type']).toBe('image/png');

      await createTrainee(ctx.db, { memberId: 'USH-2026-0002', email: 'two@example.com' });
      const other = await login('USH-2026-0002');
      await request(server).get(url).set('Cookie', other).expect(404);
      await request(server).get(url).expect(401);
    });
  });

  describe('skills (T2)', () => {
    it('caps the list at 10 and refuses hidden or unknown skills', async () => {
      const all = (await request(server).get('/api/skills')).body.skills as { id: string }[];
      await request(server)
        .put('/api/trainee/profile/skills')
        .set('Cookie', trainee)
        .send({ skills: all.slice(0, 11).map((s) => ({ skillId: s.id, level: 'BEGINNER' })) })
        .expect(400);
      await request(server)
        .put('/api/trainee/profile/skills')
        .set('Cookie', trainee)
        .send({ skills: [{ skillId: '00000000-0000-4000-8000-000000000000', level: 'BEGINNER' }] })
        .expect(400);
    });

    it('lets a trainee keep a skill the admin hid later, but not add it anew', async () => {
      const [figma, canva] = await skillIds('Figma', 'Canva');
      await request(server)
        .put('/api/trainee/profile/skills')
        .set('Cookie', trainee)
        .send({ skills: [{ skillId: figma, level: 'INTERMEDIATE' }] })
        .expect(200);
      for (const id of [figma, canva]) {
        await request(server)
          .patch(`/api/admin/skills/${id}`)
          .set('Cookie', admin)
          .send({ visible: false })
          .expect(200);
      }
      await request(server)
        .put('/api/trainee/profile/skills')
        .set('Cookie', trainee)
        .send({ skills: [{ skillId: figma, level: 'ADVANCED' }] })
        .expect(200);
      await request(server)
        .put('/api/trainee/profile/skills')
        .set('Cookie', trainee)
        .send({ skills: [{ skillId: canva, level: 'ADVANCED' }] })
        .expect(400);
      for (const id of [figma, canva]) {
        await request(server)
          .patch(`/api/admin/skills/${id}`)
          .set('Cookie', admin)
          .send({ visible: true });
      }
    });
  });

  describe('portfolio (T2)', () => {
    const form = (overrides: Record<string, unknown> = {}) =>
      JSON.stringify({
        title: 'Kigali bus routes',
        description: 'Route finder for commuters.',
        link: 'https://example.com',
        technologyIds: [],
        keepImages: [],
        ...overrides,
      });

    it('adds, edits, reorders and deletes projects', async () => {
      const [react] = await skillIds('React');
      let res = await request(server)
        .post('/api/trainee/profile/projects')
        .set('Cookie', trainee)
        .field('data', form({ technologyIds: [react] }))
        .attach('images', PNG, 'one.png')
        .attach('images', PNG, 'two.png')
        .expect(201);
      const first = res.body.profile.projects[0];
      expect(first).toMatchObject({ title: 'Kigali bus routes', link: 'https://example.com' });
      expect(first.images).toHaveLength(2);
      expect(first.technologies).toEqual([expect.objectContaining({ name: 'React' })]);

      res = await request(server)
        .put(`/api/trainee/profile/projects/${first.id}`)
        .set('Cookie', trainee)
        .field('data', form({ title: 'Bus routes', keepImages: [first.images[1]] }))
        .expect(200);
      expect(res.body.profile.projects[0]).toMatchObject({
        title: 'Bus routes',
        images: [first.images[1]],
      });

      res = await request(server)
        .post('/api/trainee/profile/projects')
        .set('Cookie', trainee)
        .field('data', form({ title: 'Second', link: '' }))
        .expect(201);
      const second = res.body.profile.projects[1];
      expect(second.link).toBeNull();
      res = await request(server)
        .post(`/api/trainee/profile/projects/${second.id}/move`)
        .set('Cookie', trainee)
        .send({ direction: 'UP' })
        .expect(200);
      expect(res.body.profile.projects.map((p: { title: string }) => p.title)).toEqual([
        'Second',
        'Bus routes',
      ]);

      res = await request(server)
        .delete(`/api/trainee/profile/projects/${second.id}`)
        .set('Cookie', trainee)
        .expect(200);
      expect(res.body.profile.projects).toHaveLength(1);
    });

    it('refuses unsafe links and more than 5 images', async () => {
      await request(server)
        .post('/api/trainee/profile/projects')
        .set('Cookie', trainee)
        .field('data', form({ link: 'javascript:alert(1)' }))
        .expect(400);
      const upload = request(server)
        .post('/api/trainee/profile/projects')
        .set('Cookie', trainee)
        .field('data', form());
      for (let n = 0; n < 6; n += 1) upload.attach('images', PNG, `${n}.png`);
      const res = await upload;
      expect(res.status).toBeGreaterThanOrEqual(400);
    });

    it("cannot touch another trainee's project", async () => {
      const res = await request(server)
        .post('/api/trainee/profile/projects')
        .set('Cookie', trainee)
        .field('data', form())
        .expect(201);
      const id = res.body.profile.projects[0].id as string;
      await createTrainee(ctx.db, { memberId: 'USH-2026-0002', email: 'two@example.com' });
      const other = await login('USH-2026-0002');
      await request(server)
        .put(`/api/trainee/profile/projects/${id}`)
        .set('Cookie', other)
        .field('data', form({ title: 'Mine now' }))
        .expect(404);
      await request(server)
        .delete(`/api/trainee/profile/projects/${id}`)
        .set('Cookie', other)
        .expect(404);
    });
  });

  describe('skills list (AD9)', () => {
    it('adds a skill and refuses a duplicate name in any case', async () => {
      const res = await request(server)
        .post('/api/admin/skills')
        .set('Cookie', admin)
        .send({ name: 'E2E Svelte', category: 'SOFTWARE_DEVELOPMENT' })
        .expect(201);
      expect(res.body.skill).toMatchObject({ name: 'E2E Svelte', visible: true, traineeCount: 0 });
      await request(server)
        .post('/api/admin/skills')
        .set('Cookie', admin)
        .send({ name: 'e2e svelte', category: 'AI_DATA' })
        .expect(409);
      await request(server)
        .post('/api/admin/skills')
        .set('Cookie', admin)
        .send({ name: 'E2E Intern', category: 'ACADEMIC_INTERNSHIP' })
        .expect(400);
    });

    it('renames and moves a skill, and audits it', async () => {
      const created = await request(server)
        .post('/api/admin/skills')
        .set('Cookie', admin)
        .send({ name: 'E2E Vue', category: 'SOFTWARE_DEVELOPMENT' });
      const res = await request(server)
        .patch(`/api/admin/skills/${created.body.skill.id}`)
        .set('Cookie', admin)
        .send({ name: 'E2E Vue.js 3', category: 'DESIGN_MEDIA' })
        .expect(200);
      expect(res.body.skill).toMatchObject({ name: 'E2E Vue.js 3', category: 'DESIGN_MEDIA' });
      const logs: { action: string }[] = await ctx.db.query(
        `SELECT action FROM audit_logs WHERE entity = 'skill' ORDER BY created_at`,
      );
      expect(logs.map((log) => log.action)).toEqual(['skill.create', 'skill.update']);
    });

    it('merges a skill: profiles and projects move to the target, levels kept', async () => {
      const dup = (
        await request(server)
          .post('/api/admin/skills')
          .set('Cookie', admin)
          .send({ name: 'E2E ReactJS', category: 'SOFTWARE_DEVELOPMENT' })
      ).body.skill.id as string;
      const [react] = await skillIds('React');
      await request(server)
        .put('/api/trainee/profile/skills')
        .set('Cookie', trainee)
        .send({ skills: [{ skillId: dup, level: 'ADVANCED' }] })
        .expect(200);
      await request(server)
        .post('/api/trainee/profile/projects')
        .set('Cookie', trainee)
        .field(
          'data',
          JSON.stringify({
            title: 'App',
            description: 'An app.',
            link: null,
            technologyIds: [dup],
            keepImages: [],
          }),
        )
        .expect(201);

      const res = await request(server)
        .post(`/api/admin/skills/${dup}/merge`)
        .set('Cookie', admin)
        .send({ intoId: react })
        .expect(200);
      const target = res.body.skills.find((s: { id: string }) => s.id === react);
      expect(target.traineeCount).toBe(1);
      expect(res.body.skills.some((s: { id: string }) => s.id === dup)).toBe(false);

      const { body } = await request(server).get('/api/trainee/profile').set('Cookie', trainee);
      expect(body.profile.skills).toEqual([
        expect.objectContaining({ name: 'React', level: 'ADVANCED' }),
      ]);
      expect(body.profile.projects[0].technologies).toEqual([
        expect.objectContaining({ name: 'React' }),
      ]);
      await request(server)
        .post(`/api/admin/skills/${react}/merge`)
        .set('Cookie', admin)
        .send({ intoId: react })
        .expect(400);
    });
  });

  describe('browse talent and public profiles (M1, M2)', () => {
    /** Makes the signed-in trainee's profile public: photo, bio, a skill, the switch on. */
    const goPublic = async (cookie: string, skill = 'React') => {
      const [id] = await skillIds(skill);
      await request(server)
        .put('/api/trainee/profile/photo')
        .set('Cookie', cookie)
        .attach('photo', PNG, 'me.png')
        .expect(200);
      await request(server)
        .put('/api/trainee/profile/skills')
        .set('Cookie', cookie)
        .send({ skills: [{ skillId: id, level: 'ADVANCED' }] })
        .expect(200);
      const { body } = await request(server)
        .put('/api/trainee/profile')
        .set('Cookie', cookie)
        .send(profileBody({ showPublicly: true }))
        .expect(200);
      return body.profile as { slug: string; photoUrl: string };
    };
    const second = async (memberId = 'USH-2026-0002', email = 'two@example.com') => {
      const user = await createTrainee(ctx.db, { memberId, email });
      return { user, cookie: await login(memberId) };
    };

    it('lists only public profiles, without contact details or member IDs', async () => {
      let res = await request(server).get('/api/talent').expect(200);
      expect(res.body).toMatchObject({ talent: [], total: 0, page: 1, pageSize: 12 });

      await goPublic(trainee);
      await second(); // has no profile content: stays hidden
      res = await request(server).get('/api/talent').expect(200);
      expect(res.body.total).toBe(1);
      const [card] = res.body.talent;
      expect(card).toMatchObject({
        slug: 'test-trainee',
        fullName: 'Test Trainee',
        headline: 'Frontend developer',
        district: 'GASABO',
        rating: null,
        completedTasks: 0,
        skillCount: 1,
      });
      expect(card.photoUrl).toMatch(/^\/api\/talent\/files\//);
      const text = JSON.stringify(res.body);
      expect(text).not.toContain('trainee@example.com');
      expect(text).not.toContain('USH-2026-0001');
      expect(res.body.skillCounts).toEqual([expect.objectContaining({ name: 'React', count: 1 })]);
    });

    it('filters by skill, search and program category, and by rating (none yet)', async () => {
      await goPublic(trainee, 'React');
      const other = await second();
      await goPublic(other.cookie, 'Figma');
      const [react, figma] = await skillIds('React', 'Figma');

      const names = async (query: string) =>
        (await request(server).get(`/api/talent?${query}`).expect(200)).body.talent.map(
          (card: { slug: string }) => card.slug,
        );
      expect(await names(`skill=${react}`)).toEqual(['test-trainee']);
      expect((await names(`skill=${react}&skill=${figma}`)).sort()).toEqual([
        'test-trainee',
        'test-trainee-2',
      ]);
      expect(await names('q=figm')).toEqual(['test-trainee-2']);
      expect(await names('minRating=4')).toEqual([]);

      const [program] = (await ctx.db.query(
        `SELECT id FROM programs WHERE category = 'DESIGN_MEDIA' LIMIT 1`,
      )) as { id: string }[];
      const [profile] = (await ctx.db.query(`SELECT id FROM trainee_profiles WHERE user_id = $1`, [
        other.user.id,
      ])) as { id: string }[];
      await ctx.db.query(
        `INSERT INTO enrolments (trainee_profile_id, program_id, status) VALUES ($1, $2, 'ACTIVE')`,
        [profile!.id, program!.id],
      );
      expect(await names('category=DESIGN_MEDIA')).toEqual(['test-trainee-2']);
      expect(await names('category=CYBERSECURITY')).toEqual([]);
      await request(server).get('/api/talent?category=NOPE').expect(400);
    });

    it('pages 12 at a time', async () => {
      for (let n = 2; n <= 14; n += 1) {
        const id = `USH-2026-${String(n).padStart(4, '0')}`;
        const other = await second(id, `t${n}@example.com`);
        await goPublic(other.cookie);
      }
      const first = await request(server).get('/api/talent').expect(200);
      expect(first.body).toMatchObject({ total: 13, page: 1 });
      expect(first.body.talent).toHaveLength(12);
      const last = await request(server).get('/api/talent?page=9').expect(200);
      expect(last.body.page).toBe(2);
      expect(last.body.talent).toHaveLength(1);
    });

    it('shows a public profile by slug, and hides it when switched off or deactivated', async () => {
      const mine = await goPublic(trainee);
      await request(server)
        .post('/api/trainee/profile/projects')
        .set('Cookie', trainee)
        .field(
          'data',
          JSON.stringify({
            title: 'App',
            description: 'An app.',
            link: 'https://example.com',
            technologyIds: [],
            keepImages: [],
          }),
        )
        .attach('images', PNG, 'shot.png')
        .expect(201);

      const res = await request(server).get(`/api/talent/${mine.slug}`).expect(200);
      expect(res.body.profile).toMatchObject({
        fullName: 'Test Trainee',
        bio: 'I build accessible web apps.',
        skills: [expect.objectContaining({ name: 'React', level: 'ADVANCED' })],
        completedTasks: [],
        reviews: [],
      });
      const image = res.body.profile.projects[0].images[0] as string;
      expect(image).toMatch(/^\/api\/talent\/files\//);
      expect(JSON.stringify(res.body)).not.toMatch(/trainee@example\.com|USH-2026/);

      // Public files are served while the profile is public, to anyone.
      await request(server).get(res.body.profile.photoUrl).expect(200);
      await request(server).get(image).expect(200);

      await request(server)
        .put('/api/trainee/profile')
        .set('Cookie', trainee)
        .send(profileBody({ showPublicly: false }))
        .expect(200);
      await request(server).get(`/api/talent/${mine.slug}`).expect(404);
      await request(server).get(res.body.profile.photoUrl).expect(404);

      await request(server)
        .put('/api/trainee/profile')
        .set('Cookie', trainee)
        .send(profileBody({ showPublicly: true }))
        .expect(200);
      await ctx.db.query(
        `UPDATE users SET status = 'DEACTIVATED' WHERE id = (
           SELECT user_id FROM trainee_profiles WHERE slug = $1)`,
        [mine.slug],
      );
      await request(server).get(`/api/talent/${mine.slug}`).expect(404);
      expect((await request(server).get('/api/talent')).body.total).toBe(0);
    });

    it('never serves files by guessing names', async () => {
      await request(server).get('/api/talent/files/../../etc/passwd').expect(404);
      await request(server)
        .get('/api/talent/files/00000000-0000-4000-8000-000000000000.png')
        .expect(404);
    });
  });
});
