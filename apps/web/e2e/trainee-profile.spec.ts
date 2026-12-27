import { expect, type Page, test } from '@playwright/test';
import { ADMIN_STATE } from './admin-session';
import { latestEmail } from './mailpit';

/*
 * T6 My profile, T2 Skills & portfolio and the AD9 Skills list, end to end
 * on the test database: an admin creates a trainee, who signs in, fills in
 * their profile, adds skills and a project and goes public; the admin then
 * adds, renames, hides and merges skills. Admin sign-in codes are per
 * account, so this runs once, on desktop, and checks 360px by resizing.
 */
const NEW_PASSWORD = 'ProfileTest2026';
/** The smallest valid PNG. */
const PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a4c40000000049454e44ae426082',
  'hex',
);
const png = (name: string) => ({ name, mimeType: 'image/png', buffer: PNG });

test.describe.configure({ mode: 'serial' });
test.use({ storageState: ADMIN_STATE });
test.beforeEach(({ page: _page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Runs once, on desktop.');
});

const stamp = `${Date.now()}${Math.floor(Math.random() * 1000)}`;

/** With E2E_SHOTS=<folder>, saves full-page screenshots at 1280 and 360px for review. */
async function shot(page: Page, name: string) {
  const folder = process.env.E2E_SHOTS;
  if (!folder) return;
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 800 });
    await page.screenshot({ path: `${folder}/${name}-${width}.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 1280, height: 800 });
}

/** No horizontal scrolling at 360px (NFR-02). */
async function fitsPhone(page: Page) {
  await page.setViewportSize({ width: 360, height: 800 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await page.setViewportSize({ width: 1280, height: 800 });
}

async function signInAsNewTrainee(page: Page) {
  const email = `profile-${stamp}@example.com`;
  const since = Date.now();
  const created = await page.request.post('/api/admin/trainees', {
    data: {
      fullName: 'Profile Trainee',
      phone: '0788 123 458',
      programs: [{ slug: 'frontend-development', mode: 'ONSITE' }],
      academicInternship: false,
      email,
    },
  });
  expect(created.status()).toBe(201);
  const { memberId } = (await created.json()) as { memberId: string };
  const password = /Temporary password: (\S+)/.exec(await latestEmail(page, email, since))![1]!;

  await page.context().clearCookies();
  await page.goto('/login');
  await page.getByLabel('Trainee or Intern ID').fill(memberId);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.getByLabel('New password').fill(NEW_PASSWORD);
  await page.getByLabel('Confirm password').fill(NEW_PASSWORD);
  await page.getByRole('button', { name: 'Continue to my dashboard' }).click();
  await expect(page).toHaveURL(/\/trainee$/);
  return memberId;
}

test('a trainee builds their profile, skills and portfolio and goes public', async ({ page }) => {
  const memberId = await signInAsNewTrainee(page);

  // T6: an empty profile, the managed name and ID, the strength checklist.
  await page.getByRole('link', { name: 'My Profile', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'My Profile' })).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'Profile strength: 0%' })).toBeVisible();
  await expect(page.locator('#main').getByText(memberId, { exact: true })).toBeVisible();
  await expect(page.getByText('Frontend Development · In progress').first()).toBeVisible();
  await fitsPhone(page);
  await shot(page, 't6-empty');

  await page.getByLabel('Headline').fill('Frontend developer · React');
  await page.getByLabel('Bio').fill('I build fast, accessible web apps for Kigali businesses.');
  await page.getByRole('combobox', { name: 'Location (district)' }).click();
  await page.getByRole('option', { name: 'Kicukiro, Kigali' }).click();
  await page.getByRole('switch', { name: 'Show my profile on the Talent Marketplace' }).click();
  await expect(page.getByRole('region', { name: 'Unsaved changes' })).toBeVisible();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Profile saved.')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Unsaved changes' })).toBeHidden();
  // Not public yet: no photo and no skill (FR-TAL-03).
  await expect(page.getByText('Add a photo, a bio and at least one skill')).toBeVisible();

  // The photo is checked before upload, then saves at once.
  await page.locator('#profile-photo').setInputFiles({
    name: 'notes.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('hello'),
  });
  await expect(page.getByText('Choose a PNG, JPG or WebP image.')).toBeVisible();
  await page.locator('#profile-photo').setInputFiles(png('me.png'));
  await expect(page.getByText('Photo updated.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remove photo' })).toBeVisible();

  // T2: add skills from the list and set a level; each change saves.
  await page.getByRole('link', { name: 'Skills & Portfolio', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Skills & Portfolio' })).toBeVisible();
  await expect(page.getByText('Add the skills you learned')).toBeVisible();
  await shot(page, 't2-empty');
  await page.getByLabel('Add skill').fill('reac');
  await page.getByRole('button', { name: 'Add React', exact: true }).click();
  await expect(page.getByText('Skills saved.').first()).toBeVisible();
  await page.getByLabel('Add skill').fill('figma');
  await page.getByRole('button', { name: 'Add Figma' }).click();
  await expect(page.getByText('2 / 10 skills')).toBeVisible();
  await page
    .getByRole('radiogroup', { name: 'Level for React' })
    .getByRole('radio', { name: 'Advanced' })
    .click();
  await expect(
    page
      .getByRole('radiogroup', { name: 'Level for React' })
      .getByRole('radio', { name: 'Advanced' }),
  ).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('button', { name: 'Remove Figma' }).click();
  await expect(page.getByText('1 / 10 skills')).toBeVisible();

  // T2: add a project with an image, edit it, add another and reorder.
  await page.getByRole('button', { name: 'Add your first project' }).click();
  const drawer = page.getByRole('dialog', { name: 'Add project' });
  await drawer.getByLabel('Title').fill('Kigali Bus Tracker');
  await drawer.getByLabel('Description').fill('Live route finder for commuters.');
  await drawer.getByLabel('React').check();
  await drawer.getByLabel('Project link').fill('javascript:alert(1)');
  await drawer.getByRole('button', { name: 'Save project' }).click();
  await expect(drawer.getByText('Enter a full web address starting with https://')).toBeVisible();
  await drawer.getByLabel('Project link').fill('https://example.com/bus');
  await drawer.locator('input[type="file"]').setInputFiles([png('one.png'), png('two.png')]);
  await expect(drawer.getByText('2 / 5 images')).toBeVisible();
  await drawer.getByRole('button', { name: 'Save project' }).click();
  await expect(page.getByText('“Kigali Bus Tracker” added to your portfolio.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Kigali Bus Tracker' })).toBeVisible();
  await page.getByLabel('Add skill').fill('ty');
  await shot(page, 't2-filled');
  await page.getByLabel('Add skill').fill('');

  await page.getByRole('button', { name: 'Edit Kigali Bus Tracker' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit project' });
  await edit.getByRole('button', { name: 'Remove image 2' }).click();
  await expect(edit.getByText('1 / 5 images')).toBeVisible();
  await edit.getByLabel('Title').fill('Bus Tracker');
  await edit.getByRole('button', { name: 'Save project' }).click();
  await expect(page.getByText('“Bus Tracker” saved.')).toBeVisible();

  await page.getByRole('button', { name: 'Add project' }).click();
  const second = page.getByRole('dialog', { name: 'Add project' });
  await second.getByLabel('Title').fill('Invoice Portal');
  await second.getByLabel('Description').fill('Billing dashboard with VAT.');
  await second.getByRole('button', { name: 'Save project' }).click();
  await expect(page.getByRole('heading', { name: 'Invoice Portal' })).toBeVisible();
  await page.getByRole('button', { name: 'Move Invoice Portal up' }).click();
  await expect(page.getByRole('heading', { level: 3 }).first()).toHaveText('Invoice Portal');
  await page.getByRole('button', { name: 'Delete Invoice Portal' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('Project deleted.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Invoice Portal' })).toBeHidden();
  await fitsPhone(page);

  // Back on T6: photo, bio and a skill make the profile public.
  await page.getByRole('link', { name: 'My Profile', exact: true }).click();
  await expect(page.getByRole('complementary').getByText('Public', { exact: true })).toBeVisible();
  await expect(page.getByRole('complementary').getByText('React', { exact: true })).toBeVisible();
  await expect(page.getByText('Add a photo, a bio and at least one skill')).toBeHidden();
  await shot(page, 't6-public');
});

test('an admin adds, renames, hides and merges skills', async ({ page }) => {
  const name = `E2E Skill ${stamp}`;
  await page.goto('/admin/content/skills');
  await expect(page.getByRole('heading', { level: 2, name: 'Skills list' })).toBeVisible();
  await expect(page.getByRole('row', { name: /^React \d+ trainee/ })).toBeVisible();
  await shot(page, 'ad9-skills');

  await page.getByRole('button', { name: 'Add skill' }).click();
  const add = page.getByRole('dialog', { name: 'Add skill' });
  await add.getByLabel('Skill name').fill('react');
  await add.getByRole('button', { name: 'Add skill' }).click();
  await expect(add.getByText('“React” is already in the list.')).toBeVisible();
  await add.getByLabel('Skill name').fill(name);
  await add.getByRole('combobox', { name: 'Category' }).click();
  await page.getByRole('option', { name: 'AI & Data' }).click();
  await add.getByRole('button', { name: 'Add skill' }).click();
  await expect(page.getByText(`${name} added to the skills list.`)).toBeVisible();

  await page.getByLabel('Search skills or categories…').fill(name);
  await page.getByRole('button', { name: `More actions for ${name}` }).click();
  await page.getByRole('menuitem', { name: 'Rename or move' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit skill' });
  await edit.getByLabel('Skill name').fill(`${name} v2`);
  await edit.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(`${name} v2 saved.`)).toBeVisible();

  const offer = page.getByRole('switch', { name: `Offer ${name} v2 to trainees` });
  await offer.click();
  await expect(offer).toHaveAttribute('aria-checked', 'false');
  await offer.click();
  await expect(offer).toHaveAttribute('aria-checked', 'true');

  await page.getByRole('button', { name: `More actions for ${name} v2` }).click();
  await page.getByRole('menuitem', { name: 'Merge into…' }).click();
  const merge = page.getByRole('dialog', { name: `Merge “${name} v2”` });
  await shot(page, 'ad9-merge');
  await merge.getByRole('combobox', { name: 'Merge into' }).click();
  await page.getByRole('option', { name: /^Power BI \(AI & Data/ }).click();
  await merge.getByRole('button', { name: 'Merge' }).click();
  await expect(page.getByText(`${name} v2 merged into Power BI.`)).toBeVisible();
  await expect(page.getByText(`No skill matches “${name}”.`)).toBeVisible();
});
