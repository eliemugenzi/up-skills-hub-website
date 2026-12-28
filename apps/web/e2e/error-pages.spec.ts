import { expect, test } from '@playwright/test';

test.describe('404 page (S5)', () => {
  test('suggests the page a typo away, searches and signposts', async ({ page }) => {
    const response = await page.goto('/cources');
    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole('heading', { level: 1, name: 'This page took a different path' }),
    ).toBeVisible();
    await expect(page.getByText(/\/cources$/)).toBeVisible();

    // "Did you mean /courses?"
    await page.getByRole('link', { name: '/courses', exact: true }).click();
    await expect(page).toHaveURL(/\/courses$/);

    await page.goto('/frontend-developmnt');
    const search = page.getByRole('searchbox', { name: 'Search programs, internships or talent' });
    // Many programs match "development": the box shows the best three and the total.
    await search.fill('development');
    const results = page.getByRole('search').getByRole('link');
    await expect(results).toHaveCount(3);
    await expect(
      page
        .getByRole('search')
        .getByText(/^\d+ matches$/)
        .first(),
    ).toBeVisible();

    await search.fill('frontend');
    await expect(results.first()).toHaveAttribute('href', '/courses/frontend-development');

    // Enter opens the first result.
    await search.press('Enter');
    await expect(page).toHaveURL(/\/courses\/frontend-development$/);

    // The signposts lead to the main sections.
    await page.goto('/nothing-here');
    const signposts = page.getByRole('navigation', { name: 'Helpful destinations' });
    await expect(signposts.getByRole('link')).toHaveCount(4);
    await expect(signposts.getByText(/\d+ career-focused programs/)).toBeVisible();
    await signposts.getByRole('link', { name: /Academic Internship/ }).click();
    await expect(page).toHaveURL(/\/internship$/);
  });
});
