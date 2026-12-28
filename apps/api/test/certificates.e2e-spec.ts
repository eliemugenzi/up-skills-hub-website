import { Role } from '@up-skills-hub/shared';
import request from 'supertest';
import { type App } from 'supertest/types';
import {
  createTestApp,
  createUser,
  loginAsAdmin,
  resetDatabase,
  seedPrograms,
  type TestApp,
} from './test-app';

/** Collects a binary response body (PDF, ZIP) as a Buffer. */
function binary(res: request.Response, done: (error: Error | null, body: Buffer) => void) {
  const chunks: Buffer[] = [];
  res.on('data', (chunk: Buffer) => chunks.push(chunk));
  res.on('end', () => done(null, Buffer.concat(chunks)));
}

describe('Certificates (e2e, AD15, FR-CRT-18..36)', () => {
  let ctx: TestApp;
  let server: App;
  let admin: string;

  const as = (cookies: string) => ({
    get: (url: string) => request(server).get(url).set('Cookie', cookies),
    post: (url: string, body: object = {}) =>
      request(server).post(url).set('Cookie', cookies).send(body),
    patch: (url: string, body: object = {}) =>
      request(server).patch(url).set('Cookie', cookies).send(body),
  });

  /** A walk-in enrolled in the given programs; returns their ID and enrolment ids by slug. */
  const walkIn = async (email: string, slugs: string[]) => {
    const created = await as(admin)
      .post('/api/admin/trainees', {
        fullName: 'Aline Uwase',
        email,
        phone: '0788 555 123',
        programs: slugs.map((slug) => ({ slug, mode: 'ONSITE' })),
        academicInternship: false,
      })
      .expect(201);
    const rows: { id: string; slug: string }[] = await ctx.db.query(
      `SELECT e.id, p.slug FROM enrolments e JOIN programs p ON p.id = e.program_id
        WHERE e.trainee_profile_id = $1`,
      [created.body.id],
    );
    return {
      traineeId: created.body.id as string,
      memberId: created.body.memberId as string,
      enrolment: (slug: string) => rows.find((row) => row.slug === slug)!.id,
    };
  };

  const fields = (enrolmentId: string, overrides: object = {}) => ({
    enrolmentId,
    recipientName: 'Aline Uwase',
    programLabel: 'Training Program / Web Design',
    startDate: '2026-09-17',
    endDate: '2026-09-20',
    issueDate: '2026-09-27',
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
    await seedPrograms(ctx.db);
    ctx.mailer.sent.length = 0;
    await createUser(ctx.db, Role.ADMIN, 'admin@example.com');
    admin = await loginAsAdmin(server, ctx.mailer);
  });

  describe('access', () => {
    const id = '00000000-0000-4000-8000-000000000000';
    const adminOnly: [string, string][] = [
      ['get', '/api/admin/certificates'],
      ['get', '/api/admin/certificates/export.csv'],
      ['get', '/api/admin/certificates/download.zip'],
      ['get', '/api/admin/certificates/candidates?q=al'],
      ['post', '/api/admin/certificates/preview'],
      ['post', '/api/admin/certificates'],
      ['get', `/api/admin/certificates/${id}`],
      ['get', `/api/admin/certificates/${id}/pdf`],
      ['patch', `/api/admin/certificates/${id}`],
      ['post', `/api/admin/certificates/${id}/revoke`],
      ['post', `/api/admin/certificates/${id}/restore`],
    ];
    const call = (method: string, url: string) =>
      (request(server) as unknown as Record<string, (u: string) => request.Test>)[method]!(url);

    it.each(adminOnly)('%s %s is for admins only', async (method, url) => {
      await call(method, url).expect(401);
      await createUser(ctx.db, Role.TRAINER, 'trainer@example.com');
      const trainer = await loginAsAdmin(server, ctx.mailer, 'trainer@example.com');
      await call(method, url).set('Cookie', trainer).send({}).expect(403);
    });
  });

  it('finds people with their programs and the label to print (FR-CRT-19, FR-CRT-33)', async () => {
    const person = await walkIn('aline@example.com', ['web-design']);
    const byName = await as(admin).get('/api/admin/certificates/candidates?q=aline').expect(200);
    expect(byName.body.candidates).toEqual([
      expect.objectContaining({
        traineeId: person.traineeId,
        memberId: person.memberId,
        enrolments: [
          expect.objectContaining({
            enrolmentId: person.enrolment('web-design'),
            programLabel: 'Training Program / Web Design',
            hasValidCertificate: false,
          }),
        ],
      }),
    ]);
    const byId = await as(admin)
      .get(`/api/admin/certificates/candidates?q=${person.memberId}`)
      .expect(200);
    expect(byId.body.candidates).toHaveLength(1);
  });

  it('previews the page that will be printed, numbered with the Trainee ID', async () => {
    const person = await walkIn('aline@example.com', ['web-design']);
    const res = await as(admin)
      .post('/api/admin/certificates/preview', fields(person.enrolment('web-design')))
      .expect(200);
    expect(res.body.html).toContain(`Certificate ID: ${person.memberId}`);
    expect(res.body.html).toContain('Aline Uwase');
    expect(res.body.html).toContain('Issue Date: 27 Sept 2026');
  });

  it('issues a certificate: number = Trainee ID, stored PDF, email, history, audit', async () => {
    const person = await walkIn('aline@example.com', ['web-design']);
    const res = await as(admin)
      .post('/api/admin/certificates', fields(person.enrolment('web-design')))
      .expect(201);
    const certificate = res.body.certificate;
    expect(certificate).toMatchObject({
      number: person.memberId,
      traineeId: person.traineeId,
      recipientName: 'Aline Uwase',
      status: 'VALID',
      version: 1,
      issuedBy: { name: expect.any(String) },
    });

    const pdf = await as(admin)
      .get(`/api/admin/certificates/${certificate.id}/pdf`)
      .buffer(true)
      .parse(binary)
      .expect(200)
      .expect('Content-Type', 'application/pdf');
    expect((pdf.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');

    const mail = ctx.mailer.lastTo('aline@example.com');
    expect(mail?.subject).toBe('Your Up Skills Hub certificate is ready');
    expect(mail?.text).toContain(person.memberId);
    expect(mail?.text).toContain(`/verify/${person.memberId}`);

    const audit = await ctx.db.query(`SELECT action FROM audit_logs WHERE entity_id = $1`, [
      certificate.id,
    ]);
    expect(audit).toEqual([{ action: 'certificate.issue' }]);

    // One valid certificate per program.
    const again = await as(admin)
      .post('/api/admin/certificates', fields(person.enrolment('web-design')))
      .expect(409);
    expect(again.body.message).toMatch(/already has a valid certificate/);
    const candidates = await as(admin).get('/api/admin/certificates/candidates?q=aline');
    expect(candidates.body.candidates[0].enrolments[0].hasValidCertificate).toBe(true);
  });

  it('gives one person the same number for every program (decided 28 Dec 2026)', async () => {
    const person = await walkIn('aline@example.com', ['web-design', 'frontend-development']);
    const first = await as(admin)
      .post('/api/admin/certificates', fields(person.enrolment('web-design')))
      .expect(201);
    const second = await as(admin)
      .post(
        '/api/admin/certificates',
        fields(person.enrolment('frontend-development'), {
          programLabel: 'Training Program / Frontend Development',
        }),
      )
      .expect(201);
    expect(first.body.certificate.number).toBe(person.memberId);
    expect(second.body.certificate.number).toBe(person.memberId);
  });

  it('validates what is printed', async () => {
    const person = await walkIn('aline@example.com', ['web-design']);
    const backwards = await as(admin)
      .post(
        '/api/admin/certificates',
        fields(person.enrolment('web-design'), { endDate: '2026-09-01' }),
      )
      .expect(400);
    expect(JSON.stringify(backwards.body)).toMatch(/end date must be on or after/);
    await as(admin)
      .post(
        '/api/admin/certificates',
        fields(person.enrolment('web-design'), { recipientName: ' ' }),
      )
      .expect(400);
    await as(admin)
      .post('/api/admin/certificates', fields('00000000-0000-4000-8000-000000000001'))
      .expect(400);
  });

  it('edits with a reason: same number, a new PDF version, the change in history (FR-CRT-34)', async () => {
    const person = await walkIn('aline@example.com', ['web-design']);
    const { id } = (
      await as(admin).post('/api/admin/certificates', fields(person.enrolment('web-design')))
    ).body.certificate;
    const edit = (body: object) => as(admin).patch(`/api/admin/certificates/${id}`, body);

    await edit({ ...fields(''), reason: '' }).expect(400);
    const unchanged = await edit({ ...fields(''), reason: 'Nothing' }).expect(400);
    expect(unchanged.body.message).toMatch(/Change at least one field/);

    ctx.mailer.sent.length = 0;
    const res = await edit({
      ...fields(''),
      recipientName: 'Aline Uwase Mukamana',
      reason: 'Spelling from the national ID',
    }).expect(200);
    expect(res.body.certificate).toMatchObject({
      number: person.memberId,
      recipientName: 'Aline Uwase Mukamana',
      version: 2,
    });
    expect(ctx.storage.files.has(`certificates/${id}/v1.pdf`)).toBe(true);
    expect(ctx.storage.files.has(`certificates/${id}/v2.pdf`)).toBe(true);
    expect(ctx.mailer.lastTo('aline@example.com')?.subject).toBe('Your certificate was updated');

    const detail = await as(admin).get(`/api/admin/certificates/${id}`).expect(200);
    expect(detail.body.history).toEqual([
      expect.objectContaining({
        event: 'EDITED',
        version: 2,
        reason: 'Spelling from the national ID',
        changes: { recipientName: { from: 'Aline Uwase', to: 'Aline Uwase Mukamana' } },
      }),
      expect.objectContaining({ event: 'ISSUED', version: 1 }),
    ]);
  });

  it('revokes and restores with reasons; a newer valid certificate blocks restoring (FR-CRT-35)', async () => {
    const person = await walkIn('aline@example.com', ['web-design']);
    const enrolmentId = person.enrolment('web-design');
    const { id } = (await as(admin).post('/api/admin/certificates', fields(enrolmentId))).body
      .certificate;

    await as(admin).post(`/api/admin/certificates/${id}/revoke`, { reason: '' }).expect(400);
    const revoked = await as(admin)
      .post(`/api/admin/certificates/${id}/revoke`, { reason: 'Issued by mistake' })
      .expect(200);
    expect(revoked.body.certificate).toMatchObject({
      status: 'REVOKED',
      revokeReason: 'Issued by mistake',
      revokedAt: expect.any(String),
    });
    expect(ctx.mailer.lastTo('aline@example.com')?.subject).toBe('Your certificate was revoked');
    await as(admin).post(`/api/admin/certificates/${id}/revoke`, { reason: 'Again' }).expect(409);

    // A new certificate for the same program is allowed once the old one is revoked.
    const replacement = (
      await as(admin).post('/api/admin/certificates', fields(enrolmentId)).expect(201)
    ).body.certificate;
    const blocked = await as(admin)
      .post(`/api/admin/certificates/${id}/restore`, { reason: 'Undo' })
      .expect(409);
    expect(blocked.body.message).toMatch(/newer certificate/);

    await as(admin)
      .post(`/api/admin/certificates/${replacement.id}/revoke`, { reason: 'Duplicate' })
      .expect(200);
    const restored = await as(admin)
      .post(`/api/admin/certificates/${id}/restore`, { reason: 'Revoked by mistake' })
      .expect(200);
    expect(restored.body.certificate).toMatchObject({ status: 'VALID', revokedAt: null });
    expect(ctx.mailer.lastTo('aline@example.com')?.subject).toBe('Your certificate is valid again');
    const audit: { action: string }[] = await ctx.db.query(
      `SELECT action FROM audit_logs WHERE entity_id = $1 ORDER BY created_at`,
      [id],
    );
    expect(audit.map((row) => row.action)).toEqual([
      'certificate.issue',
      'certificate.revoke',
      'certificate.restore',
    ]);
  });

  it('lists, filters and exports certificates (FR-CRT-31, FR-CRT-32, FR-CRT-36)', async () => {
    const aline = await walkIn('aline@example.com', ['web-design']);
    const other = await walkIn('eric@example.com', ['frontend-development']);
    await as(admin)
      .post('/api/admin/certificates', fields(aline.enrolment('web-design')))
      .expect(201);
    const eric = (
      await as(admin)
        .post(
          '/api/admin/certificates',
          fields(other.enrolment('frontend-development'), {
            recipientName: 'Eric Mugisha',
            programLabel: 'Training Program / Frontend Development',
            issueDate: '2026-12-01',
          }),
        )
        .expect(201)
    ).body.certificate;
    await as(admin).post(`/api/admin/certificates/${eric.id}/revoke`, { reason: 'Test' });

    const all = await as(admin).get('/api/admin/certificates').expect(200);
    expect(all.body).toMatchObject({ total: 2, allCount: 2 });
    expect(all.body.certificates[0].recipientName).toBe('Eric Mugisha');
    expect(all.body.programs.map((p: { name: string }) => p.name)).toEqual([
      'Frontend Development',
      'Web Design',
    ]);

    const byNumber = await as(admin).get(`/api/admin/certificates?q=${aline.memberId}`);
    expect(
      byNumber.body.certificates.map((c: { recipientName: string }) => c.recipientName),
    ).toEqual(['Aline Uwase']);
    const revoked = await as(admin).get('/api/admin/certificates?status=REVOKED');
    expect(revoked.body.total).toBe(1);
    const range = await as(admin).get('/api/admin/certificates?from=2026-11-01&to=2026-12-31');
    expect(range.body.total).toBe(1);

    const csv = await as(admin).get('/api/admin/certificates/export.csv?status=VALID').expect(200);
    expect(csv.text).toContain('Certificate ID,Recipient,Kind,Program');
    expect(csv.text).toContain(aline.memberId);
    expect(csv.text).not.toContain('Eric Mugisha');

    const zip = await as(admin)
      .get('/api/admin/certificates/download.zip')
      .buffer(true)
      .parse(binary)
      .expect(200)
      .expect('Content-Type', 'application/zip');
    // A ZIP starts with "PK" and names each PDF after its number and program.
    expect((zip.body as Buffer).subarray(0, 2).toString()).toBe('PK');
    expect((zip.body as Buffer).toString('latin1')).toContain(`${aline.memberId} Web Design.pdf`);
  });
});
