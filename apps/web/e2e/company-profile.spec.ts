import { expect, type Page, test } from '@playwright/test';
import { ADMIN_STATE } from './admin-session';
import { signInAsNewEmployer } from './employer-session';

/*
 * E7 Company profile (FR-EMP-07) on the test database: an approved employer
 * fills in their public details and contact phone, uploads a logo, and sees
 * everything again after a reload. Admin sign-in codes are per account, so
 * this runs once, on desktop, and checks 360px by resizing.
 */
const PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a4c40000000049454e44ae426082',
  'hex',
);

test.use({ storageState: ADMIN_STATE });
test.beforeEach(({ page: _page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Runs once, on desktop.');
});

const stamp = `${Date.now()}${Math.floor(Math.random() * 1000)}`;

async function shot(page: Page, name: string) {
  const folder = process.env.E2E_SHOTS;
  if (!folder) return;
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 800 });
    await page.screenshot({ path: `${folder}/${name}-${width}.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 1280, height: 800 });
}

test('an employer completes their company profile and logo', async ({ page }) => {
  const name = `E7 Company ${stamp}`;
  await signInAsNewEmployer(page, { name, email: `e7-${stamp}@example.com` });

  await page.getByRole('link', { name: 'Company profile' }).click();
  await expect(page).toHaveURL(/\/employer\/company$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Company profile' })).toBeVisible();
  await expect(page.getByLabel('Work email')).toHaveValue(`e7-${stamp}@example.com`);
  await expect(page.getByLabel('Company or display name')).toHaveValue(name);
  await shot(page, 'e7-start');

  // A bad logo is refused before upload; a PNG saves at once.
  await page.locator('#company-logo').setInputFiles({
    name: 'notes.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('hello'),
  });
  await expect(page.getByRole('alert').filter({ hasText: 'PNG, JPG or WebP' })).toBeVisible();
  await page.locator('#company-logo').setInputFiles({
    name: 'logo.png',
    mimeType: 'image/png',
    buffer: PNG,
  });
  await expect(page.getByText('Logo saved.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Replace logo' })).toBeVisible();

  // Edit the details; the preview follows; invalid input is caught first.
  await page.getByLabel('Company or display name').fill(`${name} Ltd`);
  await expect(page.getByTestId('preview-name')).toHaveText(`${name} Ltd`);
  await page.getByRole('combobox', { name: 'Industry' }).click();
  await page.getByRole('option', { name: 'Information Technology & Software' }).click();
  await page.getByRole('combobox', { name: 'District' }).click();
  await page.getByRole('option', { name: 'Gasabo, Kigali' }).click();
  await page
    .getByLabel(/^Short description/)
    .fill('We build retail software for growing businesses across Kigali.');
  await page.getByLabel(/^TIN/).fill('123');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('A TIN has 9 digits.')).toBeVisible();
  await page.getByLabel(/^TIN/).fill('104829310');
  await page.getByLabel(/^Website/).fill('https://example.rw');
  await page.getByLabel('Contact phone').fill('788 412 905');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Company profile saved.')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Unsaved changes' })).toBeHidden();
  await expect(page.getByText('3 of 3 complete')).toBeVisible();

  await page.reload();
  await expect(page.getByLabel('Company or display name')).toHaveValue(`${name} Ltd`);
  await expect(page.getByRole('combobox', { name: 'Industry' })).toContainText(
    'Information Technology & Software',
  );
  await expect(page.getByRole('combobox', { name: 'District' })).toContainText('Gasabo, Kigali');
  await expect(page.getByLabel(/^TIN/)).toHaveValue('104829310');
  await expect(page.getByLabel('Contact phone')).toHaveValue('788 412 905');
  await expect(page.getByRole('img', { name: `${name} Ltd` }).first()).toBeVisible();

  await page.setViewportSize({ width: 360, height: 800 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await page.setViewportSize({ width: 1280, height: 800 });
  await shot(page, 'e7-saved');
});
