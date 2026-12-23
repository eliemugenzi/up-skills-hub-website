import { expect, type Page, test } from '@playwright/test';
import { ADMIN_STATE } from './admin-session';
import { removeInboxMessagesFrom } from './test-admin';

/*
 * AD10 Inbox (FR-ADM-07) end to end: a visitor sends a contact message and a
 * service request on the public site, then an admin finds, annotates and
 * closes them. The senders use e2e-…@example.com and are deleted before and
 * after. Runs once, on desktop; the phone layout is checked at the end.
 */

test.describe.configure({ mode: 'serial' });
test.beforeEach(({ page: _page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Runs once, on desktop.');
});
test.beforeAll(removeInboxMessagesFrom('e2e-%@example.com'));
test.afterAll(removeInboxMessagesFrom('e2e-%@example.com'));

const stamp = Date.now();
const subject = `E2E question ${stamp}`;
const sender = `e2e-contact-${stamp}@example.com`;
const client = `e2e-client-${stamp}@example.com`;

async function sendContactMessage(page: Page) {
  await page.goto('/contact');
  await page.getByLabel(/^Name/).fill('E2E Sender');
  await page.getByLabel(/^Email/).fill(sender);
  await page.getByLabel(/^Phone/).fill('078 123 4567');
  await page.getByLabel(/^Subject/).fill(subject);
  await page.getByLabel(/^Message/).fill('Hello team,\nDo you run Saturday classes?');
  await page.getByRole('checkbox', { name: /I agree/ }).check();
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByRole('heading', { name: 'Message sent' })).toBeVisible();
}

test('a contact message reaches the inbox, gets a note and is closed', async ({ browser }) => {
  const visitor = await browser.newPage();
  await sendContactMessage(visitor);
  await visitor.close();

  const context = await browser.newContext({ storageState: ADMIN_STATE });
  const page = await context.newPage();
  await page.goto('/admin');
  await page
    .getByRole('link', { name: /^Contact messages/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/admin\/inbox$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Inbox' })).toBeVisible();

  await page.getByLabel('Search the inbox').fill(String(stamp));
  // Wait for the search to reach the URL, so it cannot close the item opened next.
  await expect(page).toHaveURL(new RegExp(`q=${stamp}`));
  const row = page
    .getByRole('list', { name: 'Messages' })
    .getByRole('link', { name: new RegExp(subject) });
  await expect(row).toHaveCount(1);
  await row.click();

  const detail = page.getByRole('article');
  await expect(detail.getByRole('heading', { name: subject })).toBeVisible();
  await expect(detail.getByText('Do you run Saturday classes?')).toBeVisible();
  await expect(detail.getByRole('link', { name: 'Reply by email' })).toHaveAttribute(
    'href',
    new RegExp(`^mailto:${sender}`),
  );
  await expect(detail.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute(
    'href',
    'https://wa.me/250781234567',
  );
  await expect(detail.getByText('New', { exact: true })).toBeVisible();

  await detail.getByLabel(/^New note/).fill('Called back about the Saturday cohort.');
  await detail.getByRole('button', { name: 'Save note' }).click();
  await expect(detail.getByText('Called back about the Saturday cohort.')).toBeVisible();
  await expect(detail.getByText('In progress', { exact: true })).toBeVisible();

  await detail.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.getByText('Marked as Closed.')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('article').getByText('Closed', { exact: true })).toBeVisible();
  await expect(page.getByRole('article').getByRole('button', { name: 'Reopen' })).toBeVisible();
  await expect(page.getByRole('article').getByText('Status changed (Closed)')).toBeVisible();

  await page.getByRole('link', { name: 'Closed', exact: true }).click();
  await expect(row).toHaveCount(1);
  await page.getByRole('link', { name: 'New', exact: true }).click();
  await expect(row).toHaveCount(0);
  await context.close();
});

test('a service request reaches its own tab with the service and budget', async ({ browser }) => {
  const visitor = await browser.newPage();
  await visitor.goto('/services?request=website-app-creation');
  const dialog = visitor.getByRole('dialog');
  await dialog.getByLabel(/^Full name/).fill('E2E Client');
  await dialog.getByLabel(/^Organisation/).fill(`E2E Café ${stamp}`);
  await dialog.getByLabel(/^Phone/).fill('078 765 4321');
  await dialog.getByLabel(/^Email/).fill(client);
  await dialog.getByLabel(/^Describe what you need/).fill('A menu website with reservations.');
  await dialog.getByLabel(/^Approximate budget/).fill('800000');
  await dialog.getByRole('checkbox').check();
  await dialog.getByRole('button', { name: 'Send request' }).click();
  await expect(dialog.getByRole('heading', { name: 'Request sent' })).toBeVisible();
  await visitor.close();

  const context = await browser.newContext({ storageState: ADMIN_STATE });
  const page = await context.newPage();
  await page.goto('/admin/inbox/service-requests');
  await page.getByLabel('Search the inbox').fill(String(stamp));
  // Wait for the search to reach the URL, so it cannot close the item opened next.
  await expect(page).toHaveURL(new RegExp(`q=${stamp}`));
  const row = page
    .getByRole('list', { name: 'Messages' })
    .getByRole('link', { name: new RegExp(`E2E Café ${stamp}`) });
  await expect(row).toHaveCount(1);
  await row.click();
  await expect(page).toHaveURL(/id=/);
  const detail = page.getByRole('article');
  await expect(detail.getByRole('heading', { name: `E2E Café ${stamp}` })).toBeVisible();
  await expect(detail.getByText('Website & App Creation').first()).toBeVisible();
  await expect(detail.getByText('800,000 RWF')).toBeVisible();

  const download = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Export CSV' }).click();
  expect((await download).suggestedFilename()).toBe('inbox.csv');

  // On a phone the open item takes the screen; Back returns to the list.
  await page.setViewportSize({ width: 360, height: 800 });
  await page.reload();
  await expect(page.getByRole('link', { name: 'Back to the inbox' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Inbox' })).toBeHidden();
  await page.getByRole('link', { name: 'Back to the inbox' }).click();
  await expect(page).not.toHaveURL(/id=/);
  await expect(page.getByRole('heading', { level: 1, name: 'Inbox' })).toBeVisible();
  await expect(row).toBeVisible();
  await context.close();
});
