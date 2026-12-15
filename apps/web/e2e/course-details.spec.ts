import { expect, test } from '@playwright/test';

test.describe('Program details (FR-CRD-01–04)', () => {
  test('shows the program sections, fee per month and register link', async ({ page }) => {
    await page.goto('/courses/frontend-development');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Frontend Development' }),
    ).toBeVisible();
    for (const section of [
      'What you will learn',
      'Jobs you can do',
      'Main tools used at work',
      'How you can start your own business',
      'Schedule',
      'Requirements',
    ]) {
      await expect(page.getByRole('heading', { level: 2, name: section })).toBeVisible();
    }

    const register = page.getByRole('link', { name: 'Register' }).locator('visible=true').last();
    await expect(register).toHaveAttribute('href', '/courses/frontend-development/apply');
    await expect(
      page
        .getByText(/70,000 RWF/)
        .locator('visible=true')
        .first(),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Download Course Outline' }).locator('visible=true'),
    ).toHaveAttribute('download');
  });

  test('FAQ answers expand from the keyboard', async ({ page }) => {
    await page.goto('/courses/frontend-development');
    const question = page.locator('summary', { hasText: 'Can I switch between Online and Onsite' });
    await question.focus();
    await page.keyboard.press('Enter');
    await expect(question.locator('..')).toHaveAttribute('open', '');
  });

  test('hides the outline button when there is no PDF', async ({ page }) => {
    await page.goto('/courses/full-stack-development');
    await expect(page.getByRole('link', { name: 'Download Course Outline' })).toHaveCount(0);
  });

  test('unknown programs return 404', async ({ page }) => {
    const response = await page.goto('/courses/no-such-course');
    expect(response?.status()).toBe(404);
  });
});
