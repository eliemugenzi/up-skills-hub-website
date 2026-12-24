/*
 * After a run, removes the run's emails from Mailpit, which the dev stack
 * shares. The e2e API sends everything from its own address (MAIL_FROM in
 * e2e/start-api.mjs), so only test mail is deleted, never the dev stack's.
 */
const MAILPIT = process.env.MAILPIT_URL ?? 'http://localhost:8025';
export const E2E_MAIL_SENDER = 'e2e-tests@upskillshub.test';

export default async function globalTeardown(): Promise<void> {
  const query = encodeURIComponent(`from:${E2E_MAIL_SENDER}`);
  try {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${query}`, { method: 'DELETE' });
    if (!res.ok) console.warn(`Could not clear test mail from Mailpit (${res.status}).`);
  } catch {
    console.warn('Mailpit is not reachable; test mail was not cleared.');
  }
}
