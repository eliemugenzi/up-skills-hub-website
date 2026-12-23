import { type Page } from '@playwright/test';

/** Mailpit from docker-compose.yml: every email the API sends in development lands here. */
export const MAILPIT = process.env.MAILPIT_URL ?? 'http://localhost:8025';

/**
 * Waits for the newest email to `to` sent after `since`, and returns its text.
 * Pass `subject` (words in it) when other emails may reach the same person
 * meanwhile, such as the inbox alerts every admin gets.
 */
export async function latestEmail(
  page: Page,
  to: string,
  since: number,
  subject?: string,
): Promise<string> {
  const query = subject ? `to:${to} subject:"${subject}"` : `to:${to}`;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const response = await page.request.get(
      `${MAILPIT}/api/v1/search?query=${encodeURIComponent(query)}&limit=1`,
    );
    const { messages } = (await response.json()) as {
      messages: { ID: string; Created: string }[];
    };
    const newest = messages[0];
    if (newest && Date.parse(newest.Created) >= since - 1000) {
      const message = await page.request.get(`${MAILPIT}/api/v1/message/${newest.ID}`);
      return ((await message.json()) as { Text: string }).Text;
    }
    await page.waitForTimeout(250);
  }
  throw new Error(`No email to ${to}`);
}
