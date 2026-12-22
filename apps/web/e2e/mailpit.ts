import { type Page } from '@playwright/test';

/** Mailpit from docker-compose.yml: every email the API sends in development lands here. */
export const MAILPIT = process.env.MAILPIT_URL ?? 'http://localhost:8025';

/** Waits for the newest email to `to` sent after `since`, and returns its text. */
export async function latestEmail(page: Page, to: string, since: number): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const response = await page.request.get(
      `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}&limit=1`,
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
