import { expect, test } from '@playwright/test';
import { ADMIN_STATE } from './admin-session';
import { E2E_PROGRAM_PREFIX, snapshotPrograms } from './test-admin';

/*
 * AD5 Programs (FR-ADM-03) end to end: an admin adds a program (saved
 * hidden), fills it in, uploads its outline, publishes it and sees it on the
 * Courses page; duplicates and deletes; unpublishes with a confirmation; and
 * edits the Academic Internship page. Everything is put back afterwards.
 * Runs in the `catalogue` project, after the other specs (see playwright.config.ts).
 */

test.describe.configure({ mode: 'serial' });
test.use({ storageState: ADMIN_STATE });

let restore: () => Promise<void> = async () => {};
test.beforeAll(async () => {
  restore = await snapshotPrograms();
});
test.afterAll(async () => {
  await restore();
});

const stamp = Date.now();
const name = `${E2E_PROGRAM_PREFIX} ${stamp}`;
const slug = `e2e-program-${stamp}`;
const PDF = Buffer.from('%PDF-1.7\n1 0 obj << >> endobj\ntrailer << >>\n%%EOF');

test('adds a hidden program, uploads its outline and publishes it', async ({ page }) => {
  await page.goto('/admin/programs');
  await expect(page.getByRole('heading', { level: 1, name: 'Programs' })).toBeVisible();
  await page.getByRole('link', { name: 'Add program' }).click();

  await page.getByLabel(/^Program name/).fill(name);
  await expect(page.getByLabel(/^Web address/)).toHaveValue(slug);
  await page.getByLabel(/^Short description/).fill('Build things that matter.');
  await page.getByLabel(/^Tuition fee/).fill('60000');
  await page.getByLabel(/^Length/).fill('3');
  await expect(page.getByText(/Estimated total: 180,000 RWF/)).toBeVisible();
  await page.getByRole('button', { name: 'Add to What you will learn' }).click();
  await page.getByLabel('What you will learn, item 1').fill('Shipping real projects');
  await page.getByRole('button', { name: 'Save program' }).click();

  await expect(page.getByRole('heading', { level: 1, name: `Edit ${name}` })).toBeVisible();
  await expect(page.getByText('Hidden: not on the website')).toBeVisible();
  expect((await page.request.get(`/courses/${slug}`)).status()).toBe(404);

  await page.locator('#program-outline').setInputFiles({
    name: 'outline.pdf',
    mimeType: 'application/pdf',
    buffer: PDF,
  });
  await expect(page.getByText('Course outline uploaded.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'outline.pdf' })).toBeVisible();

  await page
    .getByRole('region', { name: 'Visibility' })
    .getByRole('button', { name: 'Publish' })
    .click();
  await expect(page.getByText('Published: shown on the Courses page')).toBeVisible();
  await expect(page.getByLabel(/^Web address/)).toHaveAttribute('readonly', '');

  await page.goto(`/courses/${slug}`);
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await expect(page.getByText('Shipping real projects')).toBeVisible();
});

test('duplicates a program as a hidden copy and deletes the copy', async ({ page }) => {
  await page.goto(`/admin/programs?q=${encodeURIComponent(name)}`);
  await page.getByRole('button', { name: `More actions for ${name}` }).click();
  await page.getByRole('menuitem', { name: 'Duplicate' }).click();
  await expect(page.getByRole('heading', { level: 1, name: `Edit ${name} (copy)` })).toBeVisible();
  await expect(page.getByLabel(/^Web address/)).toHaveValue(`${slug}-copy`);

  await page.goto(`/admin/programs?q=${encodeURIComponent(`${name} (copy)`)}`);
  await page.getByRole('button', { name: `More actions for ${name} (copy)` }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete program' }).click();
  await expect(page.getByText(`${name} (copy) is deleted.`)).toBeVisible();
  await expect(page.getByRole('link', { name: `${name} (copy)` })).toHaveCount(0);
});

test('unpublishes a program after confirming', async ({ page }) => {
  await page.goto(`/admin/programs?q=${encodeURIComponent(name)}`);
  await page.getByRole('button', { name: `More actions for ${name}` }).click();
  await page.getByRole('menuitem', { name: 'Unpublish' }).click();
  await expect(page.getByRole('dialog')).toContainText('People already registered');
  await page.getByRole('dialog').getByRole('button', { name: 'Unpublish' }).click();
  await expect(page.getByText(`${name} is hidden from the website.`)).toBeVisible();
  expect((await page.request.get(`/courses/${slug}`)).status()).toBe(404);
});

test('edits the Academic Internship page', async ({ page }) => {
  await page.goto('/admin/programs/internship');
  await expect(
    page
      .getByRole('tab', { name: 'Academic Internship', selected: true })
      .or(page.getByRole('link', { name: 'Academic Internship', exact: true }).first()),
  ).toBeVisible();
  const intro = `Real projects, real mentors (${stamp}).`;
  await page.getByLabel(/^Page introduction/).fill(intro);
  await page.getByRole('button', { name: 'Add a stage' }).click();
  await page
    .getByLabel(/^Stage name/)
    .last()
    .fill(`Alumni ${stamp}`);
  await page
    .getByLabel(/^Description/)
    .last()
    .fill('Stay in touch with the community.');
  await page.getByRole('button', { name: 'Save internship' }).click();
  await expect(page.getByText('Internship saved. The website shows it now.')).toBeVisible();

  await page.goto('/internship');
  await expect(page.getByText(intro)).toBeVisible();
  await expect(page.getByText(`Alumni ${stamp}`)).toBeVisible();
});
