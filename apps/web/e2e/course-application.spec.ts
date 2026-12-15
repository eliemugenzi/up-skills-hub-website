import { expect, test } from '@playwright/test';

test.describe('P4 registration', () => {
  test('walks through the four steps and shows the confirmation', async ({ page }) => {
    await page.goto('/courses/frontend-development/apply');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Register with Up Skills Hub' }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Remove Frontend Development' })).toBeVisible();

    // Step 1: a mode is required.
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByText('Choose onsite or online.')).toBeVisible();
    await page.getByLabel(/Onsite – /).check();
    await page.getByLabel('Language or exam preparation').selectOption('french-a1-b2');
    await page.getByRole('button', { name: 'Continue' }).click();

    // Step 2: about you, with a phone check.
    await expect(page.getByRole('heading', { level: 2, name: 'About you' })).toBeFocused();
    await page.getByLabel('Full name').fill('Test Applicant');
    await page.getByLabel('Email').fill('applicant@example.com');
    await page.getByLabel('Phone number').fill('7812');
    await page.getByLabel('Female').check();
    await page.getByLabel('Home address').fill('Remera, Gasabo, Kigali');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByText(/Enter a Rwandan mobile number/)).toBeVisible();
    await page.getByLabel('Phone number').fill('788 123 456');
    await page.getByRole('button', { name: 'Continue' }).click();

    // Step 3: education.
    await expect(page.getByRole('heading', { level: 2, name: 'Education' })).toBeVisible();
    await page.getByLabel(/Current school/).fill('University of Rwanda');
    await page.getByLabel(/Department or field/).fill('Computer Science');
    await page.getByRole('radio', { name: 'University' }).check();
    await page.getByLabel('I have a personal laptop').check();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Step 4: payment and confirm.
    await expect(page.getByRole('heading', { level: 2, name: 'Payment & confirm' })).toBeVisible();
    await expect(page.getByText(/Mobile Money: 1329338/)).toBeVisible();
    await page.getByLabel('WhatsApp').check();
    await page.getByRole('button', { name: 'Submit registration' }).click();
    await expect(page.getByText('Please confirm to submit your registration.')).toBeVisible();
    await page.getByLabel(/I confirm the information is correct/).check();
    await page.getByLabel(/I agree that Up Skills Hub may process my data/).check();
    await page.getByRole('button', { name: 'Submit registration' }).click();

    const heading = page.getByRole('heading', { level: 1, name: 'Registration received!' });
    await expect(heading).toBeVisible();
    await expect(heading).toBeFocused();
    await expect(page.getByRole('link', { name: 'Explore more programs' })).toHaveAttribute(
      'href',
      '/courses',
    );
  });

  test('a language course from the URL is pre-selected in the dropdown', async ({ page }) => {
    await page.goto('/courses/french-a1-b2/apply');
    await expect(page.getByLabel('Language or exam preparation')).toHaveValue('french-a1-b2');
  });

  test('unknown programs show the not-found page', async ({ page }) => {
    await page.goto('/courses/not-a-course/apply');
    await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(/Register with/);
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute('content', /noindex/);
  });
});
