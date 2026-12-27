import { type AddressInfo } from 'node:net';
import { io, type Socket } from 'socket.io-client';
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
import { MessagesService } from '../src/modules/messages/messages.service';

const COVER = 'I built five responsive company sites with React and Tailwind at Up Skills Hub.';

describe('Messages (e2e, E4, T4)', () => {
  let ctx: TestApp;
  let server: App;
  let admin: string;
  let employer: string;
  let other: string;
  let trainee: string;
  let second: string;
  let skillId: string;
  let port: number;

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
    await ctx.app.listen(0);
    server = ctx.app.getHttpServer();
    port = (ctx.app.getHttpServer() as unknown as { address(): AddressInfo }).address().port;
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
  const thread = (taskId: string, cookie: string) =>
    request(server).get(`/api/messages/threads/${taskId}`).set('Cookie', cookie);
  const send = (taskId: string, cookie: string, text?: string) => {
    const req = request(server).post(`/api/messages/threads/${taskId}`).set('Cookie', cookie);
    return text === undefined ? req : req.field('body', text);
  };
  const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);

  it('opens a thread at hire that only the two people can use', async () => {
    const taskId = await hireTrainee();

    await request(server).get(`/api/messages/threads/${taskId}`).expect(401);
    await thread(taskId, admin).expect(403);
    await thread(taskId, other).expect(404);
    await thread(taskId, second).expect(404);
    await send(taskId, second, 'Hello').expect(404);

    const mine = await thread(taskId, employer).expect(200);
    expect(mine.body.thread).toMatchObject({
      taskId,
      taskStatus: 'IN_PROGRESS',
      viewerRole: 'EMPLOYER',
      other: { name: 'Test Trainee' },
      agreedBudgetRwf: 290_000,
      canSend: true,
      hasEarlier: false,
    });
    expect(mine.body.thread.messages).toEqual([
      expect.objectContaining({ event: 'HIRED', fromMe: null, body: null }),
    ]);
    const theirs = await thread(taskId, trainee).expect(200);
    expect(theirs.body.thread.viewerRole).toBe('TRAINEE');
    expect(JSON.stringify(theirs.body)).not.toContain('boss@example.com');
    expect(JSON.stringify(mine.body)).not.toContain('trainee@example.com');

    const list = await request(server)
      .get('/api/messages/threads')
      .set('Cookie', trainee)
      .expect(200);
    expect(list.body.threads).toEqual([
      expect.objectContaining({ taskId, taskTitle: 'Build company website', unread: 0 }),
    ]);
    const none = await request(server)
      .get('/api/messages/threads')
      .set('Cookie', second)
      .expect(200);
    expect(none.body.threads).toEqual([]);
  });

  it('sends text and files, counts unread and marks read', async () => {
    const taskId = await hireTrainee();

    await send(taskId, employer).expect(400);
    await send(taskId, employer, '   ').expect(400);
    await send(taskId, employer, 'x'.repeat(2001)).expect(400);
    const sent = await send(taskId, employer, 'Hi Test, please share the staging link.').expect(
      201,
    );
    expect(sent.body.message).toMatchObject({
      fromMe: true,
      body: 'Hi Test, please share the staging link.',
    });

    await request(server)
      .post(`/api/messages/threads/${taskId}`)
      .set('Cookie', trainee)
      .attach('file', Buffer.from('MZ not allowed'), 'tool.exe')
      .expect(400);
    const withFile = await request(server)
      .post(`/api/messages/threads/${taskId}`)
      .set('Cookie', trainee)
      .field('body', 'First draft attached.')
      .attach('file', PNG, 'draft/../home.png')
      .expect(201);
    const attachment = withFile.body.message.attachment;
    expect(attachment).toMatchObject({
      name: 'home.png',
      size: PNG.length,
      type: 'image/png',
    });

    const unread = await request(server)
      .get('/api/messages/unread')
      .set('Cookie', employer)
      .expect(200);
    expect(unread.body).toEqual({ unread: 1 });
    const list = await request(server)
      .get('/api/messages/threads')
      .set('Cookie', employer)
      .expect(200);
    expect(list.body.threads[0]).toMatchObject({
      unread: 1,
      lastMessage: { preview: 'First draft attached.', fromMe: false },
    });

    const file = await request(server).get(attachment.url).set('Cookie', employer).expect(200);
    expect(file.headers['content-type']).toBe('image/png');
    await request(server).get(attachment.url).set('Cookie', other).expect(404);
    await request(server).get(attachment.url).set('Cookie', admin).expect(200);

    const read = await request(server)
      .post(`/api/messages/threads/${taskId}/read`)
      .set('Cookie', employer)
      .expect(200);
    expect(read.body.readAt).toEqual(expect.any(String));
    expect(
      (await request(server).get('/api/messages/unread').set('Cookie', employer)).body,
    ).toEqual({
      unread: 0,
    });
    // The trainee sees "Seen" on their messages.
    const theirs = await thread(taskId, trainee).expect(200);
    expect(theirs.body.thread.otherReadAt).toEqual(read.body.readAt);
    expect(theirs.body.thread.messages.map((m: { fromMe: boolean | null }) => m.fromMe)).toEqual([
      null,
      false,
      true,
    ]);
  });

  it('adds a line when the work is marked done and closes once the task is cancelled', async () => {
    const taskId = await hireTrainee();
    await request(server)
      .post(`/api/trainee/jobs/${taskId}/done`)
      .set('Cookie', trainee)
      .expect(200);
    const res = await thread(taskId, employer).expect(200);
    expect(res.body.thread.messages.map((m: { event: string | null }) => m.event)).toEqual([
      'HIRED',
      'MARKED_DONE',
    ]);
    expect(res.body.thread.doneMarkedAt).toEqual(expect.any(String));

    await ctx.db.query(`UPDATE tasks SET status = 'CANCELLED' WHERE id = $1`, [taskId]);
    expect((await thread(taskId, employer).expect(200)).body.thread.canSend).toBe(false);
    await send(taskId, employer, 'Still there?').expect(409);
  });

  it('emails unread messages once, after a few minutes', async () => {
    const taskId = await hireTrainee();
    await send(taskId, employer, 'Please call me back.').expect(201);
    const messages = ctx.app.get(MessagesService);
    const before = ctx.mailer.sent.length;

    expect(await messages.emailUnread()).toBe(0);
    await ctx.db.query(
      `UPDATE messages SET created_at = now() - interval '10 minutes' WHERE sender_user_id IS NOT NULL`,
    );
    expect(await messages.emailUnread()).toBe(1);
    expect(ctx.mailer.lastTo('trainee@example.com')?.subject).toBe(
      'New message about Build company website',
    );
    // Not again for the same unread stretch.
    expect(await messages.emailUnread()).toBe(0);
    expect(ctx.mailer.sent.length).toBe(before + 1);
  });

  it('pushes new messages and read receipts over the socket', async () => {
    const taskId = await hireTrainee();
    const connect = (cookie: string) =>
      new Promise<Socket>((resolve, reject) => {
        const socket = io(`http://localhost:${port}`, {
          path: '/api/socket.io',
          addTrailingSlash: false,
          transports: ['websocket'],
          extraHeaders: { cookie },
          reconnection: false,
        });
        socket.once('connect', () => resolve(socket));
        socket.once('connect_error', reject);
      });

    const refused = io(`http://localhost:${port}`, {
      path: '/api/socket.io',
      addTrailingSlash: false,
      transports: ['websocket'],
      reconnection: false,
    });
    await new Promise<void>((resolve) => refused.once('unauthorized', () => resolve()));
    refused.close();

    const traineeSocket = await connect(trainee);
    const employerSocket = await connect(employer);
    try {
      const received = new Promise<{ taskId: string; message: { body: string; fromMe: boolean } }>(
        (resolve) => traineeSocket.once('message', resolve),
      );
      const traineeUnread = new Promise<{ unread: number }>((resolve) =>
        traineeSocket.once('unread', resolve),
      );
      await new Promise((resolve) => setTimeout(resolve, 100));
      await send(taskId, employer, 'Live hello').expect(201);
      expect(await received).toMatchObject({
        taskId,
        message: { body: 'Live hello', fromMe: false },
      });
      // The badge count arrives on every page, not only Messages.
      expect(await traineeUnread).toEqual({ unread: 1 });

      const seen = new Promise<{ taskId: string; readAt: string }>((resolve) =>
        employerSocket.once('read', resolve),
      );
      const cleared = new Promise<{ unread: number }>((resolve) =>
        traineeSocket.once('unread', resolve),
      );
      await request(server)
        .post(`/api/messages/threads/${taskId}/read`)
        .set('Cookie', trainee)
        .expect(200);
      expect(await seen).toMatchObject({ taskId, readAt: expect.any(String) });
      expect(await cleared).toEqual({ unread: 0 });
    } finally {
      traineeSocket.close();
      employerSocket.close();
    }
  });
});
