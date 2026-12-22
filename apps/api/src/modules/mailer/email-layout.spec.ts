import { email, renderHtml } from './email-layout';
import {
  adminCodeEmail,
  employerRequestReceivedEmail,
  passwordResetEmail,
  traineeAccountEmail,
} from './templates';

const brand = { webOrigin: 'https://upskillshub.rw' };
const program = {
  name: 'Frontend Development',
  mode: 'ONSITE' as const,
  fee: 70000,
  paymentFrequency: 'MONTHLY' as const,
};

describe('email frame', () => {
  it('wraps the blocks with the preview line, logo and footer', () => {
    const html = renderHtml(
      passwordResetEmail('Aline', 'https://upskillshub.rw/reset?token=abc'),
      brand,
    );

    expect(html).toContain('<html lang="en">');
    expect(html).toContain('Choose a new password. The link works for');
    expect(html).toContain('src="https://upskillshub.rw/brand/up-skills-hub-emblem-192.png"');
    expect(html).toContain('alt="Up Skills Hub logo"');
    expect(html).toContain('Excellence in IT Services');
    expect(html).toContain('href="https://upskillshub.rw/reset?token=abc"');
  });

  it('escapes everything that comes from people', () => {
    const html = renderHtml(
      employerRequestReceivedEmail('<script>alert(1)</script>', 'A & B "Ltd"'),
      brand,
    );
    expect(html).not.toContain('<script>');
    expect(html).toContain('&#60;script&#62;');
    expect(html).toContain('A &#38; B &#34;Ltd&#34;');
  });

  it('uses only DESIGN.md colours', () => {
    const allowed = new Set([
      '#0048A8',
      '#FFFFFF',
      '#E3ECF8',
      '#00336F',
      '#E4EFE8',
      '#1B4D33',
      '#1A7585',
      '#7FD4DF',
      '#F7F5EC',
      '#143D29',
      '#14202B',
      '#4A5866',
      '#DDE2E6',
      '#17703D',
      '#E2F4E8',
      '#9A5B00',
      '#FFF1D6',
    ]);
    const html = renderHtml(
      traineeAccountEmail(
        { fullName: 'Aline', memberId: 'USH-2026-0001', kind: 'TRAINEE', password: 'Temp-1234' },
        [program],
        'https://upskillshub.rw/login',
      ),
      brand,
    );
    const used = new Set(html.match(/#[0-9A-Fa-f]{6}\b/g)?.map((hex) => hex.toUpperCase()));
    expect([...used].filter((hex) => !allowed.has(hex))).toEqual([]);
  });
});

describe('plain-text version', () => {
  it('keeps every fact the HTML shows', () => {
    const message = traineeAccountEmail(
      { fullName: 'Aline', memberId: 'USH-2026-0001', kind: 'TRAINEE', password: 'Temp-1234' },
      [program],
      'https://upskillshub.rw/login',
    );
    expect(message.text).toContain('Your Trainee ID: USH-2026-0001');
    expect(message.text).toContain('Temporary password: Temp-1234');
    expect(message.text).toContain('• Frontend Development · Onsite · 70,000 RWF per month');
    expect(message.text).toContain('Log in: https://upskillshub.rw/login');
  });

  it('puts the sign-in code on its own line', () => {
    expect(adminCodeEmail('482913').text).toContain(
      'Your Up Skills Hub staff sign-in code: 482913',
    );
  });

  it('builds the text from the same blocks', () => {
    expect(email('S', 'P', [{ type: 'note', text: 'Small print' }]).text).toMatch(/^Small print\n/);
  });
});
