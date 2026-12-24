import { expect, test } from '@playwright/test';
import { ADMIN_STATE } from './admin-session';
import { E2E_TEAM_PREFIX, snapshotSiteSections } from './test-admin';

/*
 * AD9 Site content (FR-ADM-08, FR-ABT-01) end to end: an admin publishes the
 * Home hero and the training approach and sees them on the public site at
 * once, and adds a team member who appears on About Us. Every section and
 * the team are put back afterwards. Runs once, on desktop.
 */

test.describe.configure({ mode: 'serial' });
test.use({ storageState: ADMIN_STATE });
test.beforeEach(({ page: _page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Runs once, on desktop.');
});

let restore: () => Promise<void> = async () => {};
test.beforeAll(async () => {
  restore = await snapshotSiteSections();
});
test.afterAll(async () => {
  await restore();
});

const stamp = Date.now();
const subtext = `Practical training in Remera and online (${stamp}).`;
const step = `Reflect ${stamp}`.slice(0, 40);
const person = `${E2E_TEAM_PREFIX} ${stamp}`;

test('the published hero shows on Home at once, and Discard undoes edits', async ({ page }) => {
  await page.goto('/admin/content');
  await expect(page).toHaveURL(/\/admin\/content\/hero$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Site content' })).toBeVisible();
  const publish = page.getByRole('button', { name: 'Publish changes' });
  await expect(publish).toBeDisabled();

  // The highlighted words must come from the headline.
  await page.getByLabel(/^Highlighted words/).fill('nowhere to be found');
  await publish.click();
  await expect(page.getByLabel(/^Highlighted words/)).toHaveAttribute('aria-invalid', 'true');
  await page.getByRole('button', { name: 'Discard' }).click();
  await expect(page.getByLabel(/^Highlighted words/)).not.toHaveValue('nowhere to be found');

  await page.getByLabel(/^Sub-text/).fill(subtext);
  await publish.click();
  await expect(page.getByText('Home hero published. The website shows it now.')).toBeVisible();
  await expect(page.getByText(/^Last published .+ by /)).toBeVisible();

  await page.goto('/');
  await expect(page.getByText(subtext)).toBeVisible();
});

test('a training approach step can be added and moved', async ({ page }) => {
  await page.goto('/admin/content/approach');
  await page.getByRole('button', { name: 'Add step' }).click();
  const steps = page.getByRole('group', { name: /^Step \d+$/ });
  const last = steps.last();
  await last.getByLabel(/^Step name/).fill(step);
  await last.getByLabel(/^Text/).fill('Look back on what you built and plan your next goal.');
  const count = await steps.count();
  await page.getByRole('button', { name: `Move Step ${count} up` }).click();
  await page.getByRole('button', { name: 'Publish changes' }).click();
  await expect(page.getByText(/training approach published/)).toBeVisible();

  await page.goto('/about');
  const approach = page.getByRole('region', { name: 'How we turn learners into professionals' });
  await expect(approach.getByText(step)).toBeVisible();
});

test('a team member is added, shown on About Us and deleted', async ({ page }) => {
  await page.goto('/admin/content/team');
  await page.getByRole('button', { name: 'Add member' }).click();
  const drawer = page.getByRole('dialog', { name: 'Add team member' });
  await drawer.getByLabel(/^Name/).fill(person);
  await drawer.getByLabel(/^Role/).fill('Software Mentor');
  await drawer.getByLabel(/^LinkedIn/).fill('https://example.com/in/x');
  await drawer.getByRole('button', { name: 'Save member' }).click();
  await expect(drawer.getByLabel(/^LinkedIn/)).toHaveAttribute('aria-invalid', 'true');
  await drawer.getByLabel(/^LinkedIn/).fill('in/e2e-person');
  await drawer.getByRole('button', { name: 'Save member' }).click();
  await expect(page.getByText(`${person} added.`)).toBeVisible();

  await page.goto('/about');
  const team = page.getByRole('region', { name: 'Meet the people behind Up Skills Hub' });
  await expect(team.getByRole('heading', { name: person })).toBeVisible();
  await expect(team.getByRole('link', { name: `LinkedIn profile of ${person}` })).toHaveAttribute(
    'href',
    'https://www.linkedin.com/in/e2e-person',
  );

  await page.goto('/admin/content/team');
  await page.getByRole('button', { name: `Delete ${person}` }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete member' }).click();
  await expect(page.getByText(`${person} removed from the team.`)).toBeVisible();
});
