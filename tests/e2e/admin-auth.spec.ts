import { expect, test, type Page } from '@playwright/test';

const userId = '44444444-4444-4444-8444-444444444444';
const user = {
  id: userId,
  aud: 'authenticated',
  role: 'authenticated',
  email: 'admin-e2e@example.test',
  app_metadata: { provider: 'email', providers: ['email'] },
  user_metadata: { full_name: 'E2E Administrator' },
  created_at: '2026-12-13T00:00:00.000Z',
};

async function mockSignInAndProfile(page: Page, status: 'active' | 'suspended') {
  const profile = {
    id: userId,
    role: 'admin',
    is_admin: false,
    status,
  };

  await page.route('**/auth/v1/token**', route =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        access_token: 'e2e-access-token',
        token_type: 'bearer',
        expires_in: 3600,
        refresh_token: 'e2e-refresh-token',
        user,
      }),
    })
  );

  await page.route('**/auth/v1/user**', route =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(user) })
  );

  // Generic admin dashboard data calls return empty datasets. The profile route is registered
  // afterwards so it takes precedence and can exercise active/inactive account authorization.
  await page.route('**/rest/v1/**', route =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
  );
  await page.route('**/rest/v1/profiles**', async route => {
    console.log('[admin-auth-e2e] profiles request:', route.request().url());
    console.log('[admin-auth-e2e] profiles Accept:', route.request().headers()['accept']);
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(profile),
    });
  });

  page.on('console', message => {
    console.log('[admin-auth-e2e] browser console:', message.type(), message.text());
  });
  page.on('requestfailed', request => {
    console.log('[admin-auth-e2e] request failed:', request.method(), request.url(), request.failure()?.errorText);
  });
}

async function signIn(page: Page) {
  await page.goto('/login');
  await page.getByPlaceholder('name@bakenye.com').fill(user.email);
  await page.getByPlaceholder('••••••••').fill('E2E-Only-Password-2026!');
  await page.getByRole('button', { name: 'Sign In to Dashboard' }).click();
}

test('active administrator profile can enter the dashboard', async ({ page }) => {
  await mockSignInAndProfile(page, 'active');
  await signIn(page);

  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByText('Dashboard', { exact: true }).first()).toBeVisible();
});

test('suspended administrator profile is denied dashboard access', async ({ page }) => {
  await mockSignInAndProfile(page, 'suspended');
  await signIn(page);

  await expect(page).toHaveURL('/');
  await expect(page.getByRole('heading', { name: 'Bakenye Admin Portal' })).toHaveCount(0);
});
