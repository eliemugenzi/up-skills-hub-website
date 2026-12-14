import { expect, test } from '@playwright/test';

test.describe('P1 Home', () => {
  test('shows the hero, every home section and one h1', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Up Skills Hub/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Real Job Opportunities');
    for (const name of [
      'Learn skills employers need',
      'Bridge training and your first tech job',
      'Hire trained talent in 4 steps',
      "Graduates building Rwanda's digital future",
      'Digital solutions for growing businesses',
      'Ready to grow?',
    ]) {
      await expect(page.getByRole('heading', { level: 2, name })).toBeVisible();
    }
  });

  test('links course cards to their application form and shows the course count', async ({
    page,
  }) => {
    await page.goto('/');
    const enroll = page.getByRole('link', { name: /^Enroll in / });
    await expect(enroll).toHaveCount(9);
    await expect(enroll.first()).toHaveAttribute('href', /^\/courses\/[a-z0-9-]+\/apply$/);
    await expect(page.getByRole('link', { name: 'View all 9 courses' })).toHaveAttribute(
      'href',
      '/courses',
    );
  });

  test('has no horizontal scroll', async ({ page }) => {
    await page.goto('/');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test.describe('site header', () => {
  test('desktop shows the full navigation with Home marked as current', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the full menu shows from 1280px');
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Main navigation' });
    await expect(nav.getByRole('link')).toHaveCount(9);
    await expect(nav.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('banner').getByRole('link', { name: 'Hire Talent' })).toBeVisible();
  });

  test('mobile menu opens, lists every link and closes with Escape', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile-360', 'the hamburger shows below 1280px');
    await page.goto('/');
    await page.getByRole('button', { name: 'Open menu' }).click();
    const menu = page.getByRole('dialog', { name: 'Menu' });
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('link', { name: 'Hire Talent' })).toBeVisible();
    await expect(menu.getByRole('link', { name: 'Apply / Join Training' })).toBeVisible();
    await expect(menu.getByRole('navigation').getByRole('link')).toHaveCount(9);
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
  });
});

test('dashboards redirect logged-out visitors to the right login page', async ({ page }) => {
  await page.goto('/trainee');
  await expect(page).toHaveURL(/\/login\?next=%2Ftrainee$/);

  await page.goto('/admin/trainees');
  await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin%2Ftrainees$/);
});
