import { expect, type Page } from '@playwright/test';
import { latestEmail } from './mailpit';

const NEW_PASSWORD = 'ProfileTest2026';

/**
 * Needs an admin session: creates a trainee through the admin API, reads
 * the temporary password from Mailpit, then signs in as them and sets a new
 * password. Leaves the page signed in as the trainee on their dashboard.
 */
export async function signInAsNewTrainee(
  page: Page,
  {
    fullName,
    email,
    internship = false,
  }: {
    fullName: string;
    email: string;
    /** An intern on the Academic Internship. */ internship?: boolean;
  },
): Promise<string> {
  const since = Date.now();
  const created = await page.request.post('/api/admin/trainees', {
    data: {
      fullName,
      phone: '0788 123 458',
      programs: internship ? [] : [{ slug: 'frontend-development', mode: 'ONSITE' }],
      academicInternship: internship,
      internshipTrack: internship ? 'ICT' : null,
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
