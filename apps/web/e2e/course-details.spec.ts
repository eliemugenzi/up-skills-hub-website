import { expect, test } from '@playwright/test';

test.describe('Course details (FR-CRD-01–04)', () => {
  test('switching mode changes the fee and the apply link', async ({ page }) => {
    await page.goto('/courses/frontend-development');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Frontend Development' }),
    ).toBeVisible();
    for (const section of [
      'Course overview',
      'Skills you will learn',
      'Course schedule',
      'Requirements',
    ]) {
      await expect(page.getByRole('heading', { level: 2, name: section })).toBeVisible();
    }

    const onsite = page.getByRole('radio', { name: 'Onsite' }).locator('visible=true');
    await onsite.click();
    await expect(onsite).toHaveAttribute('aria-checked', 'true');

    const apply = page.getByRole('link', { name: 'Apply Now' }).locator('visible=true');
    await expect(apply).toHaveAttribute('href', '/courses/frontend-development/apply?mode=onsite');
    await expect(page.getByText('150,000 RWF').locator('visible=true').first()).toBeVisible();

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
    await page.goto('/courses/backend-development');
    await expect(page.getByRole('link', { name: 'Download Course Outline' })).toHaveCount(0);
  });

  test('unknown courses return 404', async ({ page }) => {
    const response = await page.goto('/courses/no-such-course');
    expect(response?.status()).toBe(404);
  });
});
