import { expect, test } from '@playwright/test';
import { ADMIN_STATE } from './admin-session';
import { latestEmail } from './mailpit';
import { shot } from './marketplace-helpers';
import { E2E_TRAINER_PREFIX, removeTestTrainers } from './test-admin';

/*
 * SRD 5.2 trainers (FR-TRA-01..09, FR-ADM-14) against the test API: an
 * Admin creates a walk-in in Web Design, invites a trainer for it (who is
 * given the Unassigned walk-in), the trainer signs in at the staff login and
 * sees only their people, then the Admin changes the trainer with a reason
 * and the history shows it. Runs once, on desktop (sign-in codes are per account).
 */

test.describe.configure({ mode: 'serial' });
test.use({ storageState: ADMIN_STATE });

test.beforeEach(({ page: _page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Runs once, on desktop.');
});
test.beforeAll(removeTestTrainers);
test.afterAll(removeTestTrainers);

test('an admin invites a trainer, who sees the walk-in assigned to them', async ({
  page,
  browser,
}) => {
  // Two accounts, an emailed sign-in code and several admin steps.
  test.setTimeout(90_000);
  const stamp = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const traineeName = `Trainer Flow ${stamp}`;
  const traineeEmail = `${E2E_TRAINER_PREFIX}walkin-${stamp}@example.com`;
  const trainerName = `Trainer ${stamp}`;
  const trainerEmail = `${E2E_TRAINER_PREFIX}${stamp}@example.com`;

  // 1. A walk-in in Web Design. Other runs may have left a Web Design trainer:
  //    whichever trainer they get, the invite below takes them only if Unassigned.
  await page.goto('/admin/trainees');
  await page.getByRole('button', { name: 'Create account' }).click();
  const drawer = page.getByRole('dialog', { name: 'Create account' });
  await drawer.getByText('Manual', { exact: true }).click();
  await drawer.getByLabel('Full name').fill(traineeName);
  await drawer.getByLabel('Email').fill(traineeEmail);
  await drawer.getByLabel('Phone').fill('0788 123 456');
  await drawer.getByPlaceholder(/Search \d+ programs/).fill('Web Design');
  await drawer
    .getByRole('checkbox', { name: /^Web Design/ })
    .first()
    .check();
  await drawer.getByRole('radio', { name: 'Onsite' }).first().check({ force: true });
  await drawer.getByRole('button', { name: 'Create account' }).click();
  await expect(drawer.getByText(/Account created\./)).toBeVisible();
  await page.keyboard.press('Escape');

  // 2. AD11: invite a trainer for Web Design.
  await page.goto('/admin/settings');
  await expect(page.getByRole('heading', { level: 2, name: 'Trainers' })).toBeVisible();
  await page.getByRole('button', { name: 'Invite trainer' }).click();
  const invite = page.getByRole('dialog', { name: 'Invite trainer' });
  await invite.getByRole('button', { name: 'Send invitation' }).click();
  await expect(invite.getByText('Choose at least one program or internship area.')).toBeVisible();
  await invite.getByLabel('Full name').fill(trainerName);
  await invite.getByLabel('Email').fill(trainerEmail);
  await invite.getByRole('checkbox', { name: 'Web Design (WD)' }).check();
  await invite
    .getByRole('checkbox', { name: 'Accounting, Bookkeeping & Taxation with QuickBooks (ABT)' })
    .check();
  const since = Date.now();
  await invite.getByRole('button', { name: 'Send invitation' }).click();
  await expect(page.getByText(`Invitation sent to ${trainerEmail}.`)).toBeVisible();
  const invitation = await latestEmail(page, trainerEmail, since, 'trainer account');
  const password = /Temporary password:?\s*(\S+)/.exec(invitation)![1]!;
  // What they teach shows as one tag per program, readable however long the names.
  const teaches = page
    .getByRole('row', { name: new RegExp(trainerName) })
    .getByRole('list', { name: 'Teaches' });
  await expect(teaches.getByRole('listitem')).toHaveText([
    'Accounting, Bookkeeping & Taxation with QuickBooks (ABT)',
    'Web Design (WD)',
  ]);
  await shot(page, 'ad11-trainers');

  // 3. AD2: give the walk-in to the new trainer if another one took them.
  await page.goto(`/admin/trainees?q=${encodeURIComponent(traineeName)}`);
  await page.getByRole('link', { name: traineeName }).first().click();
  const card = page.locator('section', {
    has: page.getByRole('heading', { name: 'Trainer', exact: true }),
  });
  if (!(await card.getByText(trainerName).isVisible())) {
    await card.getByRole('button', { name: /the trainer for Web Design/ }).click();
    const change = page.getByRole('dialog', { name: 'Change trainer' });
    await change.getByLabel('Trainer').click();
    await page.getByRole('option', { name: new RegExp(trainerName) }).click();
    await change.getByLabel(/Reason/).fill('Test setup');
    await change.getByRole('button', { name: 'Change trainer' }).click();
  }
  await expect(card.getByText(trainerName).first()).toBeVisible();

  // 4. The trainer signs in at the staff login and sees only their people (FR-TRA-09).
  const trainerContext = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const trainer = await trainerContext.newPage();
  await trainer.goto('/admin/login');
  await trainer.getByLabel('Email').fill(trainerEmail);
  await trainer.getByLabel('Password', { exact: true }).fill(password);
  const codeSince = Date.now();
  await trainer.getByRole('button', { name: 'Continue' }).click();
  const code = /\b(\d{6})\b/.exec(
    await latestEmail(trainer, trainerEmail, codeSince, 'sign-in code'),
  )![1]!;
  await trainer.getByLabel('6-digit verification code').fill(code);
  await expect(trainer).toHaveURL(/\/first-login$/);
  await trainer.getByLabel('New password').fill('Trainer2026x');
  await trainer.getByLabel('Confirm password').fill('Trainer2026x');
  await trainer.getByRole('button', { name: 'Continue to my dashboard' }).click();
  // FR-CRT-46: the review queue is the trainer's home; their people are one click away.
  await expect(trainer).toHaveURL(/\/trainer\/requests$/, { timeout: 20_000 });
  await expect(trainer.getByRole('heading', { level: 1, name: 'Review queue' })).toBeVisible();
  await expect(trainer.getByText('No requests waiting')).toBeVisible();
  await trainer.getByRole('link', { name: 'My trainees & interns' }).first().click();
  await expect(trainer).toHaveURL(/\/trainer\/people$/, { timeout: 20_000 });
  await expect(
    trainer.getByRole('heading', { level: 1, name: 'My trainees & interns' }),
  ).toBeVisible();
  await expect(trainer.getByText(traineeName).first()).toBeVisible();
  await expect(trainer.getByText(traineeEmail)).toHaveCount(0);
  // Admin pages are not for trainers.
  await trainer.goto('/admin/trainees');
  await expect(trainer).toHaveURL(/\/trainer/);
  await trainerContext.close();

  // 5. The Admin makes the walk-in Unassigned with a reason; the history shows it.
  await page.reload();
  await card.getByRole('button', { name: /the trainer for Web Design/ }).click();
  const change = page.getByRole('dialog', { name: 'Change trainer' });
  await change.getByLabel('Trainer').click();
  await page.getByRole('option', { name: 'Unassigned' }).click();
  await change.getByRole('button', { name: 'Change trainer' }).click();
  await expect(change.getByText('Give a reason for the change.')).toBeVisible();
  await change.getByLabel(/Reason/).fill('Trainer on leave');
  await change.getByRole('button', { name: 'Change trainer' }).click();
  await expect(page.getByText('This person is now Unassigned.')).toBeVisible();
  await page.reload();
  await expect(card.getByText(`${trainerName} removed; Unassigned`)).toBeVisible();
  await expect(card.getByText(/Trainer on leave/)).toBeVisible();

  // The list's Unassigned filter finds them.
  await page.goto(`/admin/trainees?trainer=unassigned&q=${encodeURIComponent(traineeName)}`);
  await expect(page.getByRole('link', { name: traineeName }).first()).toBeVisible();
});
