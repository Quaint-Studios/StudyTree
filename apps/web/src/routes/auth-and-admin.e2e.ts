import { expect, test } from '@playwright/test';

test('auth lifecycle: signup -> /learn -> /account opt-in -> logout -> login', async ({ page }) => {
  const uniqueEmail = `learner-${Date.now()}@studytree.example`;

  await page.goto('/signup');
  await expect(page.getByRole('heading', { name: 'Create your free account' })).toBeVisible();

  await page.getByLabel('Display name').fill('E2E Learner');
  await page.getByLabel('Email').fill(uniqueEmail);
  await page.getByLabel('Password', { exact: true }).fill('secure-pass-123');
  await page.getByRole('radio', { name: '18 or older' }).click();
  await page.getByRole('button', { name: 'Create Account' }).click();

  await expect(page).toHaveURL(/\/learn/);
  await expect(page.getByRole('heading', { name: /Welcome back, E2E Learner/ })).toBeVisible();

  await page.goto('/account');
  await expect(page.getByRole('heading', { name: 'Account Settings' })).toBeVisible();
  await expect(page.getByText('assigned by an administrator')).toHaveCount(0);

  await page.getByRole('checkbox', { name: /Parent/ }).click();
  await page.getByRole('button', { name: 'Save Role Settings' }).click();
  await expect(page.getByText('Role settings updated.')).toBeVisible();

  const logoutResponse = await page.request.post('/logout');
  expect(logoutResponse.ok() || logoutResponse.status() === 303).toBe(true);

  await page.goto('/login');
  await page.getByLabel('Email').fill(uniqueEmail);
  await page.getByLabel('Password', { exact: true }).fill('secure-pass-123');
  await page.getByRole('button', { name: 'Sign In' }).click();

  await expect(page).toHaveURL(/\/learn/);
});
