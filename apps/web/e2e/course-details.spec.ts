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
    await expect(register).toHaveAttribute('href', '/register?program=frontend-development');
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

  test('shows the fee, duration and estimated total from the guide', async ({ page }) => {
    await page.goto('/courses/software-engineering');
    const desktop = (page.viewportSize()?.width ?? 0) >= 1024;
    if (desktop) {
      // The sticky summary card (lg and up).
      const summary = page.getByRole('complementary', { name: 'Program summary' });
      await expect(summary).toContainText('70,000 RWF / month');
      await expect(summary).toContainText('5 months');
      await expect(summary).toContainText(/Estimated total\s*350,000 RWF/);
      await expect(summary).toContainText('one-time registration fee of 5,000 RWF');
    } else {
      // The mobile register bar.
      await expect(page.getByText('70,000 RWF / month · 5 months')).toBeVisible();
    }
  });

  test('shows "to be confirmed" and no total for the CPA program', async ({ page }) => {
    await page.goto('/courses/cpa-examination-preparation');
    await expect(
      page.getByText('Fee to be confirmed').locator('visible=true').first(),
    ).toBeVisible();
    await expect(
      page.getByText('Duration to be confirmed').locator('visible=true').first(),
    ).toBeVisible();
    await expect(page.getByText('Estimated total')).toHaveCount(0);
  });

  test('week-based language exams list their exams and have no total', async ({ page }) => {
    await page.goto('/courses/english-exam-preparation');
    await expect(page.getByRole('heading', { level: 2, name: 'Exams covered' })).toBeVisible();
    await expect(page.getByText('TOEFL iBT')).toBeVisible();
    await expect(page.getByText('6 weeks').locator('visible=true').first()).toBeVisible();
    await expect(page.getByText('Estimated total')).toHaveCount(0);
  });

  test('the internship entry opens /internship', async ({ page }) => {
    await page.goto('/courses/academic-internship');
    await expect(page).toHaveURL(/\/internship$/);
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
