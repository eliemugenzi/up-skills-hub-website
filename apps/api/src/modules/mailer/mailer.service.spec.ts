import { ConfigService } from '@nestjs/config';
import { type Env, validateEnv } from '../../config/env';
import { MailerService, RESEND_ENDPOINT } from './mailer.service';

const base = {
  WEB_ORIGIN: 'http://localhost:3000',
  DATABASE_URL: 'postgres://ush:ush@localhost:5434/up_skills_hub',
  JWT_ACCESS_SECRET: 'a-test-secret-that-is-at-least-32-characters-long',
  MAIL_FROM: 'Up Skills Hub <no-reply@upskillshub.rw>',
};

function mailer(raw: Record<string, string>): MailerService {
  const env = validateEnv({ ...base, ...raw });
  return new MailerService(new ConfigService<Env, true>(env));
}

const message = { subject: 'Hello', text: 'Plain', html: '<p>Html</p>' };

describe('MailerService', () => {
  const fetchMock = jest.fn();
  beforeEach(() => {
    fetchMock.mockReset();
    jest.spyOn(globalThis, 'fetch').mockImplementation(fetchMock);
  });
  afterEach(() => jest.restoreAllMocks());

  describe('through Resend', () => {
    const service = () => mailer({ MAIL_TRANSPORT: 'RESEND', RESEND_API_KEY: 're_test_key' });

    it('posts the message to the Resend API with the key', async () => {
      fetchMock.mockResolvedValue(new Response(JSON.stringify({ id: 'abc' }), { status: 200 }));

      await service().send('someone@example.com', message);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(url).toBe(RESEND_ENDPOINT);
      expect(init.method).toBe('POST');
      expect((init.headers as Record<string, string>).Authorization).toBe('Bearer re_test_key');
      expect(JSON.parse(init.body as string)).toEqual({
        from: 'Up Skills Hub <no-reply@upskillshub.rw>',
        to: ['someone@example.com'],
        subject: 'Hello',
        text: 'Plain',
        html: '<p>Html</p>',
      });
    });

    it("throws with Resend's reason, without the key, when it refuses", async () => {
      fetchMock.mockResolvedValue(
        new Response(JSON.stringify({ statusCode: 403, message: 'The domain is not verified.' }), {
          status: 403,
        }),
      );

      const sending = service().send('someone@example.com', message);

      await expect(sending).rejects.toThrow(
        'Resend refused the email (403): The domain is not verified.',
      );
      await expect(sending).rejects.not.toThrow(/re_test_key/);
    });
  });

  it('uses SMTP, not Resend, outside production by default', async () => {
    // Port 9 (discard) refuses the connection quickly; Resend must not be called.
    const service = mailer({
      SMTP_HOST: '127.0.0.1',
      SMTP_PORT: '9',
      RESEND_API_KEY: 're_test_key',
    });

    await expect(service.send('someone@example.com', message)).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
