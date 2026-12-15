import { expect, test } from '@playwright/test';

test.describe('Programs page (FR-CRS-01–03)', () => {
  test('lists programs and filters them through the URL', async ({ page }) => {
    await page.goto('/courses');
    await expect(page.getByRole('heading', { level: 1, name: 'Our Programs' })).toBeVisible();
    const cards = page.getByRole('link', { name: /^View program: / });
    const total = await cards.count();
    expect(total).toBeGreaterThan(0);
    await expect(page.getByText(/Registration fee: 5,000 RWF/)).toBeVisible();

    const tab = page.getByRole('button', { name: 'Software Development' });
    await tab.click();
    await expect(page).toHaveURL(/category=software-development/);
    await expect(tab).toHaveAttribute('aria-pressed', 'true');
    await expect(cards).not.toHaveCount(total);

    await page.getByRole('searchbox', { name: 'Search programs' }).fill('frontend');
    await expect(page).toHaveURL(/q=frontend/);
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toHaveAttribute('aria-label', 'View program: Frontend Development');
  });

  test('shows an empty state with a way to clear the filters', async ({ page }) => {
    await page.goto('/courses?q=no-such-program-xyz');
    await expect(page.getByText('No programs match your search')).toBeVisible();
    await page.getByRole('link', { name: 'Clear filters' }).click();
    await expect(page).toHaveURL(/\/courses$/, { timeout: 15_000 });
    await expect(page.getByRole('searchbox', { name: 'Search programs' })).toHaveValue('');
    await expect(page.getByRole('link', { name: /^View program: / }).first()).toBeVisible();
  });

  test('opens a program from its card', async ({ page }) => {
    await page.goto('/courses');
    await page
      .getByRole('link', { name: /^View program: / })
      .first()
      .click();
    await expect(page).toHaveURL(/\/courses\/[a-z0-9-]+$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });
});
