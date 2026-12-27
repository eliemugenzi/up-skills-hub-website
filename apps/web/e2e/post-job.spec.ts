import { expect, type Page, test } from '@playwright/test';
import { ADMIN_STATE } from './admin-session';
import { signInAsNewEmployer } from './employer-session';

/*
 * M5–M7 on the test database (FR-PST-01–03, FR-EMP-04): an approved
 * employer posts a task with an attachment, pays the posting fee with the
 * simulated MTN MoMo prompt (declined first, then approved), reaches
 * "Payment received" and opens the receipt; a second task is paid through
 * the simulated card checkout. Admin sign-in codes are per account, so this
 * runs once, on desktop, and checks 360px by resizing for screenshots.
 */
test.use({ storageState: ADMIN_STATE });
test.beforeEach(({ page: _page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Runs once, on desktop.');
});

const stamp = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
const PDF = Buffer.from('%PDF-1.4\n%E2E task brief\n');

async function shot(page: Page, name: string) {
  const folder = process.env.E2E_SHOTS;
  if (!folder) return;
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 800 });
    await page.screenshot({ path: `${folder}/${name}-${width}.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 1280, height: 800 });
}

async function describeTask(page: Page, title: string) {
  await page.goto('/jobs/new');
  await expect(page.getByRole('heading', { name: 'Describe your task' })).toBeVisible();
  await page.getByLabel(/^Task title/).fill(title);
  await page
    .getByLabel(/^Description/)
    .fill('A responsive five-page website for our retail software business in Kigali.');
  await page.getByLabel('Search the skills list').fill('React');
  await page.getByRole('button', { name: 'Add React', exact: true }).click();
  await expect(page.getByText('1 / 5 selected')).toBeVisible();
  await page.getByLabel(/^Budget/).fill('300000');
  await expect(page.getByText('3,000 RWF')).toHaveCount(2);
}

// Saving and paying run a server action, the API and storage, then render the
// next page: allow for a busy machine while the whole suite runs.
const NAVIGATION = { timeout: 20_000 };

test('an employer posts a task, pays the fee by MoMo and gets a receipt', async ({ page }) => {
  // Admins aren't employers: the page explains who posts tasks.
  await page.goto('/jobs/new');
  await expect(page.getByText('Only employers post tasks')).toBeVisible();

  const email = `m5-${stamp}@example.com`;
  await signInAsNewEmployer(page, { name: `M5 Employer ${stamp}`, email });

  await describeTask(page, `E2E website ${stamp}`);
  await page.getByLabel(/^Attachments/).setInputFiles({
    name: 'imena-brief.pdf',
    mimeType: 'application/pdf',
    buffer: PDF,
  });
  await expect(page.getByText('imena-brief.pdf')).toBeVisible();
  await shot(page, 'm5-post-job');
  await page.getByRole('button', { name: 'Continue to payment' }).click();

  await expect(page).toHaveURL(/\/jobs\/new\/[0-9a-f-]+\/pay$/, NAVIGATION);
  await expect(page.getByText('Simulated payment: no money is charged')).toBeVisible();
  await expect(page.getByText(`E2E website ${stamp}`)).toBeVisible();
  await page.getByLabel(/^MTN MoMo phone number/).fill('0731234567');
  await page.getByRole('button', { name: 'Pay 3,000 RWF' }).click();
  await expect(page.getByText('Enter an MTN number (078 or 079).')).toBeVisible();
  await page.getByLabel(/^MTN MoMo phone number/).fill('0788 412 905');
  await shot(page, 'm6-pay-fee');

  // The payer declines on the (simulated) phone prompt.
  await page.getByRole('button', { name: 'Pay 3,000 RWF' }).click();
  const prompt = page.getByRole('dialog', { name: 'Approve the 3,000 RWF payment' });
  await expect(prompt).toBeVisible();
  await expect(prompt.getByText(/remaining/)).toBeVisible();
  await expect(prompt.getByLabel(/PIN/i)).toHaveCount(0);
  await shot(page, 'm6-prompt');
  await prompt.getByRole('button', { name: 'Decline' }).click();
  await expect(page.getByText('The payment was declined.', { exact: false })).toBeVisible();

  // Then pays.
  await page.getByRole('button', { name: 'Pay 3,000 RWF' }).click();
  await expect(prompt).toBeVisible();
  await prompt.getByRole('button', { name: 'Approve payment' }).click();

  await expect(page).toHaveURL(/\/jobs\/new\/[0-9a-f-]+\/done$/, NAVIGATION);
  await expect(page.getByRole('heading', { name: 'Payment received' })).toBeVisible();
  await expect(page.getByText(/3,000 RWF · MTN MoMo · Ref MP\d+/)).toBeVisible();
  await expect(page.getByText('In progress')).toBeVisible();
  await shot(page, 'm7-payment-received');

  await page.getByRole('link', { name: 'Download receipt' }).click();
  await expect(page).toHaveURL(/\/receipts\/[0-9a-f-]+$/, NAVIGATION);
  await expect(page.getByRole('heading', { name: 'Receipt' })).toBeVisible();
  await expect(page.getByText('Simulated payment: no money was charged.')).toBeVisible();
  await expect(page.getByText(`M5 Employer ${stamp}`)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Print / Save as PDF' })).toBeVisible();
  await shot(page, 'receipt');

  // A paid task can't be edited or paid again: both pages lead to "Payment received".
  await page.goBack();
  await expect(page).toHaveURL(/\/done$/, NAVIGATION);
  const taskUrl = page.url().replace(/\/done$/, '');
  await page.goto(`${taskUrl}/pay`);
  await expect(page).toHaveURL(/\/done$/, NAVIGATION);
});

test('an employer pays by card through the simulated checkout', async ({ page, browser }) => {
  // Visitors are sent to the employer login, which brings them back here.
  const visitor = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const visitorPage = await visitor.newPage();
  await visitorPage.goto('/jobs/new');
  await expect(visitorPage).toHaveURL(/\/login\?as=employer&next=%2Fjobs%2Fnew$/, NAVIGATION);
  await visitor.close();

  await signInAsNewEmployer(page, { name: `M6 Card ${stamp}`, email: `m6-${stamp}@example.com` });
  await describeTask(page, `E2E card task ${stamp}`);
  await page.getByRole('button', { name: 'Continue to payment' }).click();
  await expect(page).toHaveURL(/\/pay$/, NAVIGATION);

  await page.getByLabel(/^Card \(Visa \/ Mastercard\)/).check();
  await page.getByRole('button', { name: 'Pay 3,000 RWF' }).click();
  await expect(page).toHaveURL(/\/pay\/simulated\/SIM-/, NAVIGATION);
  await expect(page.getByRole('heading', { name: 'Simulated card checkout' })).toBeVisible();
  await expect(page.getByText('No card details are collected.', { exact: false })).toBeVisible();
  await expect(page.getByText(`E2E card task ${stamp}`)).toBeVisible();
  await shot(page, 'card-checkout');
  await page.getByRole('button', { name: 'Pay 3,000 RWF' }).click();

  await expect(page).toHaveURL(/\/jobs\/new\/[0-9a-f-]+\/done$/, NAVIGATION);
  await expect(page.getByText(/3,000 RWF · Card \(Visa \/ Mastercard\) · Ref CD\d+/)).toBeVisible();
});
