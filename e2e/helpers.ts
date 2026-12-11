import { expect, type Page } from '@playwright/test';

export async function registerViaUi(
  page: Page,
  email: string,
  password = 'correct horse battery',
): Promise<void> {
  await page.goto('/events');
  await expect(page).toHaveURL(/\/login/);
  await page.getByRole('link', { name: /create an account/i }).click();
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Upcoming events' })).toBeVisible();
}
