import { expect, test } from '@playwright/test';

test.describe('Courses page (FR-CRS-01–03)', () => {
  test('lists courses and filters them through the URL', async ({ page }) => {
    await page.goto('/courses');
    await expect(page.getByRole('heading', { level: 1, name: 'Our Courses' })).toBeVisible();
    const cards = page.getByRole('link', { name: /^View details for / });
    const total = await cards.count();
    expect(total).toBeGreaterThan(0);

    await page.getByRole('button', { name: 'Onsite' }).click();
    await expect(page).toHaveURL(/mode=onsite/);
    await expect(page.getByRole('button', { name: 'Onsite' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await page.getByRole('searchbox', { name: 'Search courses' }).fill('development');
    await expect(page).toHaveURL(/q=development/);
    await expect(page.getByRole('status').filter({ hasText: /course/ })).not.toHaveText(
      `${total} courses`,
    );
    await expect(cards).not.toHaveCount(total);
    for (const label of await cards.evaluateAll((links) =>
      links.map((link) => link.getAttribute('aria-label') ?? ''),
    )) {
      expect(label.toLowerCase()).toContain('development');
    }
  });

  test('shows an empty state with a way to clear the filters', async ({ page }) => {
    await page.goto('/courses?q=no-such-course-xyz');
    await expect(page.getByText('No courses match your filters')).toBeVisible();
    await page.getByRole('link', { name: 'Clear filters' }).click();
    await expect(page).toHaveURL(/\/courses$/, { timeout: 15_000 });
    await expect(page.getByRole('searchbox', { name: 'Search courses' })).toHaveValue('');
    await expect(page.getByRole('link', { name: /^View details for / }).first()).toBeVisible();
  });

  test('opens a course from its card', async ({ page }) => {
    await page.goto('/courses');
    await page
      .getByRole('link', { name: /^View details for / })
      .first()
      .click();
    await expect(page).toHaveURL(/\/courses\/[a-z0-9-]+$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });
});
