import { expect, test } from '@playwright/test';

/*
 * P9 Success Stories. The stories come from the admin (AD12) and start
 * empty, so this checks the tabs and that each shows stories or its empty
 * state; admin-stories.spec.ts publishes stories and checks them here.
 */

test('success stories: testimonials by default, tabs switch through ?tab=', async ({ page }) => {
  await page.goto('/success-stories');
  await expect(page.getByRole('heading', { level: 1, name: 'Success Stories' })).toBeVisible();

  const tabs = page.getByRole('navigation', { name: 'Story categories' });
  await expect(tabs.getByRole('link', { name: 'Testimonials' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(page.getByRole('heading', { level: 2, name: 'Testimonials' })).toBeAttached();

  await tabs.getByRole('link', { name: 'Internship experiences' }).click();
  await expect(page).toHaveURL(/\?tab=internships$/);
  await expect(page.getByRole('figure', { name: 'A word from our CEO' })).toHaveCount(0);
  await expect(tabs.getByRole('link', { name: 'Internship experiences' })).toHaveAttribute(
    'aria-current',
    'page',
  );

  await tabs.getByRole('link', { name: 'Projects by trainees' }).click();
  await expect(page).toHaveURL(/\?tab=projects$/);
  await expect(
    page.getByRole('heading', { level: 2, name: 'Projects by trainees' }),
  ).toBeAttached();
});

test('success stories: an unknown tab falls back to testimonials', async ({ page }) => {
  await page.goto('/success-stories?tab=nope');
  await expect(
    page
      .getByRole('navigation', { name: 'Story categories' })
      .getByRole('link', { name: 'Testimonials' }),
  ).toHaveAttribute('aria-current', 'page');
});
