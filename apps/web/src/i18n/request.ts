import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { getRequestConfig } from 'next-intl/server';

/**
 * English only at launch (SRD Q9). Interface text lives in one JSON file per
 * area under messages/<locale>/ (for example messages/en/home.json holds the
 * "Home" namespace), so screens can be added without editing a shared file.
 * Kinyarwanda and French are added as messages/rw/ and messages/fr/.
 */
const messagesDir = join(process.cwd(), 'messages');

async function loadMessages(locale: string): Promise<Record<string, unknown>> {
  const dir = join(messagesDir, locale);
  const files = (await readdir(dir)).filter((file) => file.endsWith('.json')).sort();
  const parts = await Promise.all(
    files.map(
      async (file) =>
        JSON.parse(await readFile(join(dir, file), 'utf8')) as Record<string, unknown>,
    ),
  );
  const messages: Record<string, unknown> = {};
  for (const part of parts) {
    for (const [namespace, value] of Object.entries(part)) {
      if (namespace in messages)
        throw new Error(`Duplicate message namespace "${namespace}" in messages/${locale}`);
      messages[namespace] = value;
    }
  }
  return messages;
}

export default getRequestConfig(async () => {
  const locale = 'en';
  return { locale, messages: await loadMessages(locale) };
});
