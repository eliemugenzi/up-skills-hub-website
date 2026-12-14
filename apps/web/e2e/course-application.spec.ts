import { expect, test } from '@playwright/test';

test.describe('P4 course application', () => {
  test('shows validation errors, then submits and shows the confirmation', async ({ page }) => {
    await page.goto('/courses/frontend-development/apply');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Apply for Frontend Development' }),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Submit application' }).click();
    await expect(page.getByText('Enter your full name.')).toBeVisible();
    await expect(page.getByText('Choose online or onsite.')).toBeVisible();
    await expect(page.getByLabel('Full name')).toBeFocused();

    await page.getByLabel('Full name').fill('Test Applicant');
    await page.getByLabel('Phone number').fill('7812');
    await page.getByLabel('Email').fill('applicant@example.com');
    await page.getByRole('button', { name: 'Submit application' }).click();
    await expect(page.getByText(/Enter a Rwandan mobile number/)).toBeVisible();

    await page.getByLabel('Phone number').fill('78 123 4567');
    await page.getByText('Onsite', { exact: true }).click();
    await page.getByLabel('Preferred start date').fill('2027-01-12');
    await page.getByLabel('Education level').selectOption('university');
    await page.getByLabel(/I agree that Up Skills Hub may process my data/).check();
    await page.getByRole('button', { name: 'Submit application' }).click();

    const heading = page.getByRole('heading', { level: 1, name: 'Application received!' });
    await expect(heading).toBeVisible();
    await expect(heading).toBeFocused();
    await expect(page.getByText(/applicant@example\.com/)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Explore more courses' })).toHaveAttribute(
      'href',
      '/courses',
    );
  });

  test('unknown courses show the not-found page', async ({ page }) => {
    await page.goto('/courses/not-a-course/apply');
    await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(/Apply for/);
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute('content', /noindex/);
  });
});

test('pre-selects the mode chosen on the course page', async ({ page }) => {
  await page.goto('/courses/frontend-development/apply?mode=onsite');
  await expect(page.getByRole('radio', { name: /onsite/i })).toBeChecked();
  await page.goto('/courses/frontend-development/apply?mode=bogus');
  await expect(page.getByRole('radio', { name: /onsite/i })).not.toBeChecked();
  await expect(page.getByRole('radio', { name: /online/i })).not.toBeChecked();
});
