import { expect, type Locator, type Page, request, test } from '@playwright/test';
import { ADMIN_STATE } from './admin-session';
import { signInAsNewEmployer } from './employer-session';
import { applyingTrainee, fitsPhone, liveTask, shot } from './marketplace-helpers';

/*
 * E5 Complete a task, T3 Completed, T5 My Ratings and E6 Payments
 * (FR-HIR-04, FR-HIR-05, FR-EMP-04, FR-TRN-05, FR-TRN-06), on the test
 * database. The employer confirms the work, records the direct payment and
 * rates the trainee; the trainee confirms the money arrived and rates the
 * employer back; both see it in their lists. Runs once, on desktop.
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
const TITLE = `E5 Website ${tag}`;
const COMPANY = `E5 Employer ${tag}`;
const FIRST = `Done${tag}`;
const TRAINEE = { name: `${FIRST} Mugisha`, email: `done-${tag}@example.com` };
/** The star a user clicks: the label around the hidden radio. */
const star = (scope: Page | Locator, name: string) =>
  scope.locator('label', {
    has: ('page' in scope && typeof scope.page === 'function'
      ? scope.page()
      : (scope as Page)
    ).getByRole('radio', { name }),
  });

test('the employer completes and rates; the trainee confirms payment and rates back', async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(150_000);
  const admin = await request.newContext({ baseURL, storageState: ADMIN_STATE });
  await signInAsNewEmployer(page, { name: COMPANY, email: `e5-${tag}@example.com` });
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
  expect((await trainee.request.post(`/api/trainee/jobs/${taskId}/done`)).status()).toBe(200);

  // E5 step 1: from My Jobs, confirm the work and record the payment.
  await page.goto('/employer/jobs');
  await page.getByRole('button', { name: `Actions for ${TITLE}` }).click();
  await page.getByRole('menuitem', { name: 'Complete task' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Complete task' })).toBeVisible(
    NAVIGATION,
  );
  await expect(page.getByText(`Trainee: ${TRAINEE.name}`)).toBeVisible();
  await expect(page.getByText(/Marked done on/)).toBeVisible();
  await page.getByRole('button', { name: 'Confirm completion' }).click();
  await expect(page.getByText('Confirm the work was delivered as agreed.')).toBeVisible();
  await expect(page.getByText('Choose how you paid.')).toBeVisible();
  await page.getByRole('checkbox', { name: `${FIRST} delivered the work as agreed` }).check();
  await expect(page.getByRole('textbox', { name: `Amount paid to ${FIRST}` })).toHaveValue(
    '290000',
  );
  await page.getByRole('radio', { name: 'Airtel Money' }).check();
  await page.getByRole('textbox', { name: /Reference/ }).fill('AM2612270091');
  await shot(page, 'e5-complete');
  await page.getByRole('button', { name: 'Confirm completion' }).click();

  // E5 step 2: rate the trainee.
  await expect(page.getByRole('heading', { level: 1, name: `Rate ${TRAINEE.name}` })).toBeVisible(
    NAVIGATION,
  );
  await expect(page.getByRole('heading', { name: `How was working with ${FIRST}?` })).toBeVisible();
  await star(page, '5 stars').click();
  await expect(page.getByText('Excellent')).toBeVisible();
  await page.getByRole('checkbox', { name: 'On time' }).check();
  await page.getByRole('checkbox', { name: 'High quality' }).check();
  await page
    .getByRole('textbox', { name: /Comment/ })
    .fill('Delivered every page early and explained each step clearly.');
  await shot(page, 'e5-rate');
  await page.getByRole('button', { name: 'Submit rating' }).click();

  // E5 done.
  await expect(page.getByRole('heading', { level: 1, name: 'Task completed' })).toBeVisible(
    NAVIGATION,
  );
  await expect(page.getByText('5 out of 5 stars')).toBeVisible();
  await expect(page.getByText(`${FIRST} will rate you too.`)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Edit rating' })).toBeVisible();
  await shot(page, 'e5-done');
  await fitsPhone(page);

  // T4: the thread shows the completion in words, and the list previews it.
  await trainee.goto('/trainee/messages');
  await expect(
    trainee.getByText(new RegExp(`${COMPANY} confirmed the task is complete`)),
  ).toBeVisible(NAVIGATION);
  await expect(trainee.getByText('Task completed').first()).toBeVisible();
  await expect(trainee.getByText(/Messages\.event/)).toHaveCount(0);

  // T3 Completed: confirm the money arrived, then rate the employer.
  await trainee.goto('/trainee/jobs?tab=completed');
  await expect(
    trainee.getByText(new RegExp(`recorded paying 290,000 RWF by Airtel Money`)),
  ).toBeVisible(NAVIGATION);
  await trainee.getByRole('button', { name: 'Confirm payment received' }).click();
  await trainee.getByRole('button', { name: 'Yes, I received it' }).click();
  await expect(trainee.getByText('Payment received')).toBeVisible(NAVIGATION);
  await shot(trainee, 't3-completed');
  await trainee.getByRole('link', { name: `Rate ${COMPANY}` }).click();

  // T5: the received rating is there, and the dialog rates the employer.
  const dialog = trainee.getByRole('dialog', { name: `Rate ${COMPANY}` });
  await expect(dialog).toBeVisible(NAVIGATION);
  await expect(trainee.getByText('Delivered every page early')).toBeVisible();
  await shot(trainee, 't5-rate-dialog');
  await star(dialog, '4 stars').click();
  await dialog.getByRole('checkbox', { name: 'Paid on time' }).check();
  await dialog.getByRole('button', { name: 'Submit rating' }).click();
  await expect(dialog).toBeHidden(NAVIGATION);
  await expect(trainee.getByText('Rating submitted. Thank you!')).toBeVisible();
  await trainee.getByRole('link', { name: /^Given/ }).click();
  await expect(trainee.getByText(COMPANY).first()).toBeVisible(NAVIGATION);
  await expect(trainee.getByRole('link', { name: 'Edit' })).toBeVisible();
  await trainee.getByRole('link', { name: /^Received/ }).click();
  await expect(trainee.getByText('5.0')).toBeVisible(NAVIGATION);
  await shot(trainee, 't5-ratings');
  await fitsPhone(trainee);

  // E6: the fee with its receipt, then the trainee payment, now confirmed.
  await page.goto('/employer');
  await page
    .getByRole('navigation', { name: 'Dashboard' })
    .getByRole('link', { name: 'Payments' })
    .first()
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Payments' })).toBeVisible(NAVIGATION);
  await expect(page.getByRole('link', { name: `View receipt for ${TITLE}` })).toBeVisible();
  await shot(page, 'e6-fees');
  await page.getByRole('link', { name: 'Payments to trainees' }).click();
  await expect(page.getByText('Trainee confirmed').first()).toBeVisible(NAVIGATION);
  await expect(page.getByText('290,000 RWF').first()).toBeVisible();
  await shot(page, 'e6-trainees');
  await fitsPhone(page);

  await trainee.context().close();
  await admin.dispose();
});
