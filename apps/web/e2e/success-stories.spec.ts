import { expect, test } from '@playwright/test';

test('success stories: testimonials by default, tabs switch through ?tab=', async ({ page }) => {
  await page.goto('/success-stories');
  await expect(page.getByRole('heading', { level: 1, name: 'Success Stories' })).toBeVisible();

  const tabs = page.getByRole('navigation', { name: 'Story categories' });
  await expect(tabs.getByRole('link', { name: 'Testimonials' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(page.locator('blockquote').first()).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Projects by trainees' })).toBeVisible();

  await tabs.getByRole('link', { name: 'Internship experiences' }).click();
  await expect(page).toHaveURL(/\?tab=internships$/);
  await expect(tabs.getByRole('link', { name: 'Internship experiences' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(page.locator('blockquote').first()).toBeVisible();

  await tabs.getByRole('link', { name: 'Projects by trainees' }).click();
  await expect(page).toHaveURL(/\?tab=projects$/);
  await expect(page.getByRole('heading', { level: 3 }).first()).toBeVisible();
});

test('success stories: an unknown tab falls back to testimonials', async ({ page }) => {
  await page.goto('/success-stories?tab=nope');
  await expect(
    page
      .getByRole('navigation', { name: 'Story categories' })
      .getByRole('link', { name: 'Testimonials' }),
  ).toHaveAttribute('aria-current', 'page');
});
