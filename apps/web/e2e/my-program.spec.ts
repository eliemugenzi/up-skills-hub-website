import { expect, request, test } from '@playwright/test';
import { ADMIN_STATE } from './admin-session';
import { fitsPhone, shot } from './marketplace-helpers';
import { signInAsNewTrainee } from './trainee-session';

/*
 * T7 My program (FR-TRN-01), on the test database. A new trainee sees their
 * program with nothing filled in; staff set the schedule and topics, record
 * a month's fee and post an announcement; the trainee sees all of it. Once
 * the program is completed the page switches to its graduated state.
 */

test.describe.configure({ mode: 'serial' });
test.use({ storageState: ADMIN_STATE });
test.beforeEach(({ page: _page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Runs once, on desktop.');
});

const NAVIGATION = { timeout: 20_000 };
const tag = Array.from({ length: 6 }, () =>
  String.fromCharCode(97 + Math.floor(Math.random() * 26)),
).join('');
const NAME = `Program${tag} Uwase`;
const EMAIL = `t7-${tag}@example.com`;
const NOTICE = `Remera lab open ${tag}`;

test('staff fill in a program; the trainee sees it, then the graduated state', async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const adminApi = await request.newContext({ baseURL, storageState: ADMIN_STATE });
  const memberId = await signInAsNewTrainee(page, { fullName: NAME, email: EMAIL });

  // Match the exact ID: other specs create trainees at the same time.
  const list = (await (
    await adminApi.get(`/api/admin/trainees?q=${encodeURIComponent(memberId)}`)
  ).json()) as { trainees: { id: string; memberId: string }[] };
  const traineeId = list.trainees.find((row) => row.memberId === memberId)!.id;
  const { programs } = (await (await adminApi.get('/api/admin/programs')).json()) as {
    programs: { id: string; slug: string }[];
  };
  const programId = programs.find((program) => program.slug === 'frontend-development')!.id;

  // T7 before staff have filled anything in.
  await page.goto('/trainee');
  await page.getByRole('link', { name: 'Open my program' }).click();
  await expect(page).toHaveURL(/\/trainee\/program\?enrolment=/, NAVIGATION);
  await expect(page.getByRole('heading', { level: 1, name: 'My program' })).toBeVisible(NAVIGATION);
  await expect(page.getByRole('heading', { name: 'Frontend Development' })).toBeVisible();
  await expect(page.getByText('Schedule to be confirmed')).toBeVisible();
  await expect(page.getByText('0 of 6 topics covered')).toBeVisible();
  await expect(page.getByText('No announcements yet.', { exact: false })).toBeVisible();
  await expect(page.getByText('70,000 RWF / month')).toBeVisible();

  // Staff: Program progress on the trainee's page.
  const admin = await browser.newPage({ storageState: ADMIN_STATE });
  await admin.goto(`/admin/trainees/${traineeId}?tab=program`);
  const panel = admin.getByRole('region', { name: 'Frontend Development' });
  await panel.getByLabel(/Class schedule/).fill('Tue & Thu 09:00–12:00');
  const topics = panel.getByRole('group', { name: /Topics covered/ }).getByRole('checkbox');
  await topics.nth(0).check();
  await topics.nth(1).check();
  await panel.getByRole('combobox', { name: 'Topic being taught now' }).click();
  await admin.getByRole('option').nth(1).click();
  await panel.getByRole('button', { name: 'Save progress' }).click();
  await expect(panel.getByText('Progress saved.', { exact: false })).toBeVisible(NAVIGATION);

  // Record the first month's fee; a missing reference is refused first.
  await panel
    .getByRole('button', { name: /^Record payment for / })
    .first()
    .click();
  const dialog = admin.getByRole('dialog', { name: /Record the fee for/ });
  await dialog.getByRole('button', { name: 'Record payment' }).click();
  await expect(dialog.getByText('Enter the payment reference.')).toBeVisible();
  await dialog.getByLabel(/Payment reference/).fill(`MP${tag}`);
  await dialog.getByRole('button', { name: 'Record payment' }).click();
  await expect(dialog).toBeHidden(NAVIGATION);
  await expect(panel.getByRole('cell', { name: 'Paid' }).first()).toBeVisible(NAVIGATION);
  await shot(admin, 'admin-program-progress');

  // Staff: an announcement on the program's edit page.
  await admin.goto(`/admin/programs/${programId}`);
  const section = admin.getByRole('region', { name: 'Announcements' });
  await section.getByLabel('Title').fill(NOTICE);
  await section
    .getByLabel(/Message/)
    .fill('The Remera training room is open Monday to Friday 14:00–17:00 for practice.');
  await section.getByRole('button', { name: 'Post announcement' }).click();
  await expect(section.getByRole('heading', { name: NOTICE })).toBeVisible(NAVIGATION);
  await shot(admin, 'admin-program-announcements');

  // The trainee sees all of it.
  await page.reload();
  await expect(page.getByText('Tue & Thu 09:00–12:00')).toBeVisible(NAVIGATION);
  await expect(page.getByText('2 of 6 topics covered')).toBeVisible();
  await expect(page.getByText('In progress', { exact: true }).nth(1)).toBeVisible();
  await expect(page.getByRole('heading', { name: NOTICE })).toBeVisible();
  await expect(page.getByText('Paid', { exact: true }).first()).toBeVisible();
  await shot(page, 't7-my-program');
  await fitsPhone(page);

  // Completed: every topic covered, profile prompt, no announcements, no certificate yet.
  const detail = (await (await adminApi.get(`/api/admin/trainees/${traineeId}`)).json()) as {
    trainee: { enrolments: { id: string }[] };
  };
  const today = new Date(Date.now() + 2 * 3_600_000).toISOString().slice(0, 10);
  expect(
    (
      await adminApi.post(
        `/api/admin/trainees/${traineeId}/enrolments/${detail.trainee.enrolments[0]!.id}/complete`,
        { data: { completedOn: today } },
      )
    ).status(),
  ).toBe(200);
  await page.reload();
  await expect(page.getByText('100% · Completed')).toBeVisible(NAVIGATION);
  await expect(page.getByRole('heading', { name: 'What you learned', exact: true })).toBeVisible();
  await expect(page.getByText('6 of 6 topics covered')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Go to My Profile' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Announcements' })).toHaveCount(0);
  await shot(page, 't7-my-program-completed');
  await fitsPhone(page);

  // Tidy up the shared program's announcement.
  const { announcements } = (await (
    await adminApi.get(`/api/admin/programs/${programId}/announcements`)
  ).json()) as { announcements: { id: string; title: string }[] };
  for (const item of announcements.filter((a) => a.title === NOTICE)) {
    await adminApi.delete(`/api/admin/programs/${programId}/announcements/${item.id}`);
  }
  await admin.close();
  await adminApi.dispose();
});

test('AD11 Fees has the monthly fee due day', async ({ page }) => {
  await page.goto('/admin/settings/fees');
  await expect(page.getByRole('spinbutton', { name: /Due by day of the month/ })).toHaveValue('5');
});
