import { expect, test } from '@playwright/test';

test('learning catalogue renders for signed-out visitors', async ({ page }) => {
  await page.goto('/learn');

  await expect(
    page.getByRole('heading', { name: 'Learn a little. Remember a lot.' })
  ).toBeVisible();
  await expect(page.getByText('Your lessons are open to explore.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sign in', exact: true })).toHaveAttribute('href', '/login');
});

test('admin sign-in screen renders without a configured backend', async ({ page }) => {
  await page.goto('/login');

  await expect(page.getByRole('heading', { name: 'Bakenye Admin Portal' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Staff Sign In' })).toBeVisible();
});

test('learning catalogue fits a narrow mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/learn');

  await expect(
    page.getByRole('heading', { name: 'Learn a little. Remember a lot.' })
  ).toBeVisible();
  const hasHorizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(hasHorizontalOverflow).toBe(false);
});
