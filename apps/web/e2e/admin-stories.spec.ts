import { expect, type Page, test } from '@playwright/test';
import { ADMIN_STATE } from './admin-session';
import { E2E_STORY_PREFIX, snapshotStories } from './test-admin';

/*
 * AD12 Success stories (FR-ADM-08, FR-STR-01–03) end to end: a story needs
 * the person's consent before it can be published; published stories,
 * projects and the CEO message show on the public Success Stories page at
 * once. Everything is put back afterwards. Runs once, on desktop.
 */

test.describe.configure({ mode: 'serial' });
test.use({ storageState: ADMIN_STATE });
test.beforeEach(({ page: _page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Runs once, on desktop.');
});

let restore: () => Promise<void> = async () => {};
test.beforeAll(async () => {
  restore = await snapshotStories();
});
test.afterAll(async () => {
  await restore();
});

const stamp = Date.now();
const person = `${E2E_STORY_PREFIX} ${stamp}`;
const quote = `The mentors pushed me to ship real work (${stamp}).`;
const project = `${E2E_STORY_PREFIX} project ${stamp}`;
const drawer = (page: Page) => page.getByRole('dialog');

test('a story needs consent to be published, then shows on the website', async ({ page }) => {
  await page.goto('/admin/stories');
  await expect(page.getByRole('heading', { level: 1, name: 'Success stories' })).toBeVisible();
  await page.getByRole('button', { name: 'Upload testimonial' }).click();

  await drawer(page)
    .getByLabel(/^Person/)
    .fill(person);
  await drawer(page)
    .getByRole('combobox', { name: /^Program/ })
    .click();
  await drawer(page).getByRole('option', { name: 'Other (type it)' }).click();
  await drawer(page)
    .getByLabel(/^Program name/)
    .fill('Frontend Development');
  await drawer(page)
    .getByLabel(/^Quote/)
    .fill(quote);
  await drawer(page).getByRole('button', { name: 'Publish' }).click();
  await expect(drawer(page).getByLabel(/person agreed/)).toHaveAttribute('aria-invalid', 'true');

  await drawer(page).getByRole('button', { name: 'Save as hidden' }).click();
  await expect(page.getByText(`${person}’s story is saved.`)).toBeVisible();
  const card = page.getByRole('listitem').filter({ hasText: person });
  await expect(card.getByText('No consent recorded')).toBeVisible();
  await expect(card.getByRole('button', { name: `Show ${person} on the website` })).toHaveCount(0);

  await page.goto('/success-stories');
  await expect(page.getByText(quote)).toHaveCount(0);

  await page.goto('/admin/stories');
  await card.getByRole('button', { name: `Edit ${person}` }).click();
  await drawer(page)
    .getByLabel(/person agreed/)
    .check();
  await drawer(page).getByRole('button', { name: 'Publish' }).click();
  await expect(card.getByText(/^Consent recorded/)).toBeVisible();

  await page.goto('/success-stories');
  await expect(page.getByText(quote)).toBeVisible();
});

test('a featured story shows on Home', async ({ page }) => {
  await page.goto('/admin/stories');
  const card = page.getByRole('listitem').filter({ hasText: person });
  await card.getByRole('button', { name: `Edit ${person}` }).click();
  await drawer(page).getByLabel('Feature on Home').check();
  await drawer(page).getByRole('button', { name: 'Publish' }).click();
  await expect(card.getByText('Featured on Home')).toBeVisible();

  await page.goto('/');
  const section = page.locator('#stories');
  await expect(
    section.getByRole('heading', { level: 2, name: "Graduates building Rwanda's digital future" }),
  ).toBeVisible();
  await expect(section.getByText(person).first()).toBeVisible();
});

test('filters narrow the list and keep the choice in the address', async ({ page }) => {
  await page.goto('/admin/stories');
  await page.getByLabel('Status').click();
  await page.getByRole('option', { name: /^Hidden/ }).click();
  await expect(page).toHaveURL(/status=hidden/);
  await expect(page.getByRole('listitem').filter({ hasText: person })).toHaveCount(0);
  await page.getByLabel('Status').click();
  await page.getByRole('option', { name: /^Published/ }).click();
  await expect(page.getByRole('listitem').filter({ hasText: person })).toBeVisible();
});

test('a project and the CEO message show on the Success Stories page', async ({ page }) => {
  await page.goto('/admin/stories/projects');
  await page.getByRole('button', { name: 'Add project' }).click();
  await drawer(page)
    .getByLabel(/^Project title/)
    .fill(project);
  await drawer(page)
    .getByLabel(/^Description/)
    .fill('Orders for local farmers.');
  await drawer(page)
    .getByLabel(/^Technologies/)
    .fill('React, Node.js');
  await drawer(page)
    .getByLabel(/^Trainee names/)
    .fill(person);
  await drawer(page).getByRole('button', { name: 'Save & publish' }).click();
  await expect(page.getByText(`${project} is added.`)).toBeVisible();

  await page.goto('/admin/stories/ceo');
  const ceoQuote = `We train people to build things that matter (${stamp}).`;
  await page.getByLabel(/^Name/).fill(`${E2E_STORY_PREFIX} CEO`);
  await page.getByLabel(/^Role/).fill('Founder & CEO');
  await page.getByLabel(/^Message/).fill(ceoQuote);
  await page.getByLabel('Show on the website').check();
  await page.getByRole('button', { name: 'Publish changes' }).click();
  await expect(page.getByText('The CEO message is saved.')).toBeVisible();

  await page.goto('/success-stories');
  const ceo = page.getByRole('figure', { name: 'A word from our CEO' });
  await expect(ceo).toContainText(ceoQuote);
  await expect(page.getByRole('heading', { level: 3, name: project })).toBeVisible();
});

test('deleting a story asks first', async ({ page }) => {
  await page.goto('/admin/stories');
  const card = page.getByRole('listitem').filter({ hasText: person });
  await card.getByRole('button', { name: `Delete ${person}’s story` }).click();
  await expect(drawer(page).getByText('Delete testimonial?')).toBeVisible();
  await drawer(page).getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText(`${person} is deleted.`)).toBeVisible();
  await expect(card).toHaveCount(0);
});
