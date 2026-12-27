import { expect, request, test } from '@playwright/test';
import { ADMIN_STATE } from './admin-session';
import { signInAsNewEmployer } from './employer-session';
import { applyingTrainee, fitsPhone, liveTask, shot } from './marketplace-helpers';

/*
 * E4 / T4 Messages (FR-HIR-02, FR-EMP-05, FR-TRN-07), on the test database.
 * An employer hires a trainee; both open Messages in their own browser. Each
 * line arrives live in the other's window: text, a file, read receipts and
 * the "marked the work as done" line. Runs once, on desktop.
 */

test.describe.configure({ mode: 'serial' });
test.use({ storageState: ADMIN_STATE });
test.beforeEach(({ page: _page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Runs once, on desktop.');
});

const NAVIGATION = { timeout: 20_000 };
const LIVE = { timeout: 10_000 };
const tag = Array.from({ length: 6 }, () =>
  String.fromCharCode(97 + Math.floor(Math.random() * 26)),
).join('');
const TITLE = `E4 Website ${tag}`;
const COMPANY = `E4 Employer ${tag}`;
const TRAINEE = {
  name: `Hired ${tag[0]!.toUpperCase()}${tag.slice(1)}`,
  email: `hired-${tag}@example.com`,
};
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

test('the employer and the hired trainee message each other live', async ({
  page,
  browser,
  baseURL,
}) => {
  // Sets up a live task and a hired trainee, like completion and disputes.
  test.setTimeout(150_000);
  const admin = await request.newContext({ baseURL, storageState: ADMIN_STATE });
  await signInAsNewEmployer(page, { name: COMPANY, email: `e4-${tag}@example.com` });
  const taskId = await liveTask(page.request, admin, TITLE);
  const trainee = await applyingTrainee(browser, page, admin, baseURL!, TRAINEE, taskId, 280_000);
  const { applicants } = (await (
    await page.request.get(`/api/employer/tasks/${taskId}/applicants`)
  ).json()) as { applicants: { id: string }[] };
  expect(
    (
      await page.request.post(`/api/employer/applications/${applicants[0]!.id}/hire`, {
        data: { agreedBudgetRwf: 290_000, deliveryDays: 10 },
      })
    ).status(),
  ).toBe(200);

  // T4: the thread is there from the hire, with the task on the right.
  await trainee.goto('/trainee');
  await trainee
    .getByRole('navigation', { name: 'Dashboard' })
    .getByRole('link', { name: /^Messages/ })
    .first()
    .click();
  await expect(trainee.getByRole('heading', { level: 1, name: 'Messages' })).toBeVisible(
    NAVIGATION,
  );
  await expect(trainee.getByText(new RegExp(`${COMPANY} hired you`))).toBeVisible(NAVIGATION);
  const traineeSummary = trainee.getByRole('complementary', { name: 'Task summary' }).last();
  await expect(traineeSummary.getByText('290,000 RWF')).toBeVisible();

  // E4: the employer writes while the trainee is elsewhere in the dashboard.
  await trainee.goto('/trainee/jobs');
  const traineeNav = trainee.getByRole('navigation', { name: 'Dashboard' });
  await expect(traineeNav.getByRole('link', { name: /^Messages$/ })).toBeVisible(NAVIGATION);
  await page.goto('/employer');
  await page
    .getByRole('navigation', { name: 'Dashboard' })
    .getByRole('link', { name: /^Messages/ })
    .first()
    .click();
  await expect(page.getByText(new RegExp(`You hired ${TRAINEE.name}`))).toBeVisible(NAVIGATION);
  const employerBox = page.getByRole('textbox', { name: 'Message' });
  await employerBox.fill('Welcome aboard! Please share the staging link when it is ready.');
  await employerBox.press('Enter');
  const employerLog = page.getByRole('log');
  await expect(employerLog.getByText('Welcome aboard!', { exact: false })).toBeVisible(LIVE);

  // Without a reload: the trainee's badge shows 1 and a toast names the sender.
  await expect(traineeNav.getByRole('link', { name: /^Messages\s*1/ })).toBeVisible(LIVE);
  await expect(trainee.getByText(`New message from ${COMPANY}.`, { exact: false })).toBeVisible(
    LIVE,
  );
  await shot(trainee, 't4-badge');

  // Opening the conversation reads it: the badge clears live.
  await traineeNav.getByRole('link', { name: /^Messages/ }).click();
  const traineeLog = trainee.getByRole('log');
  await expect(traineeLog.getByText('Welcome aboard!', { exact: false })).toBeVisible(NAVIGATION);
  await expect(traineeNav.getByRole('link', { name: /^Messages$/ })).toBeVisible(LIVE);
  // The trainee's open window reads it: the employer sees "Seen".
  await expect(employerLog.getByText('Seen')).toBeVisible(LIVE);

  // T4: a reply with a file.
  await trainee.locator('input[type="file"]').setInputFiles({
    name: 'home-draft.png',
    mimeType: 'image/png',
    buffer: PNG,
  });
  await expect(trainee.getByRole('button', { name: 'Remove home-draft.png' })).toBeVisible();
  await trainee.getByRole('textbox', { name: 'Message' }).fill('First draft of the home page.');
  await trainee.getByRole('button', { name: 'Send' }).click();
  await expect(employerLog.getByText('First draft of the home page.')).toBeVisible(LIVE);
  const file = employerLog.getByRole('link', { name: /home-draft\.png/ });
  await expect(file).toBeVisible();
  const download = await page.request.get((await file.getAttribute('href'))!);
  expect(download.headers()['content-type']).toBe('image/png');
  await shot(page, 'e4-messages');

  // T4: marking the work done from the summary posts a line the employer sees live.
  await traineeSummary.getByRole('button', { name: 'Mark work as done' }).click();
  await trainee.getByRole('dialog').getByRole('button', { name: 'Mark as done' }).click();
  await expect(
    employerLog.getByText(new RegExp(`${TRAINEE.name} marked the work as done`)),
  ).toBeVisible(LIVE);
  await expect(traineeLog.getByText(/You marked the work as done/)).toBeVisible(LIVE);
  await expect(trainee.getByRole('dialog')).toBeHidden(NAVIGATION);
  await expect(traineeSummary.getByText(/Marked done/)).toBeVisible(NAVIGATION);
  await expect(traineeSummary.getByRole('button', { name: 'Mark work as done' })).toHaveCount(0);
  await shot(trainee, 't4-messages');
  await fitsPhone(trainee);

  // Phones: the list first, then one conversation with a way back.
  await trainee.setViewportSize({ width: 360, height: 800 });
  await trainee.goto('/trainee/messages');
  await expect(trainee.getByRole('list', { name: 'Your conversations' })).toBeVisible(NAVIGATION);
  await expect(trainee.getByRole('log')).toBeHidden();
  await trainee.getByRole('link', { name: new RegExp(TITLE) }).click();
  await expect(trainee.getByRole('log')).toBeVisible(NAVIGATION);
  await expect(trainee.getByRole('link', { name: 'All conversations' })).toBeVisible();
  await shot(trainee, 't4-phone-thread');

  await trainee.context().close();
  await admin.dispose();
});

test('someone with no hires sees an empty Messages page', async ({ page }) => {
  await signInAsNewEmployer(page, {
    name: `E4 Empty ${tag}`,
    email: `e4-empty-${tag}@example.com`,
  });
  await page.goto('/employer/messages');
  await expect(page.getByText('No conversations yet')).toBeVisible(NAVIGATION);
  await expect(page.getByRole('link', { name: 'Go to My Jobs' })).toBeVisible();
});
