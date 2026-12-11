import { expect, test } from '@playwright/test';

import { E2E_ADMIN } from './fixtures.js';

test('an admin creates, edits, adds seats and deletes an event', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill(E2E_ADMIN.email);
  await page.getByLabel('Password', { exact: true }).fill(E2E_ADMIN.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Upcoming events' })).toBeVisible();

  await page.getByRole('link', { name: 'Admin' }).click();
  await expect(page.getByRole('heading', { name: 'Manage events' })).toBeVisible();
  await page.screenshot({ path: 'docs/screenshots/admin-events.png', fullPage: true });

  const code = `E2E-NEW-${Date.now()}`;
  await page.getByRole('button', { name: 'New event' }).click();
  const formDialog = page.getByRole('dialog', { name: 'New event' });
  await formDialog.getByLabel('Event code').fill(code);
  await formDialog.getByLabel('Name').fill('Crafted UI Night');
  await formDialog.getByLabel('Venue').fill('T-Hub');
  await formDialog.getByLabel('Category').fill('workshop');
  await formDialog.getByLabel('Date and time').fill('2028-01-15T18:30');
  await formDialog.getByLabel('Price (₹)').fill('499.50');
  await formDialog.getByLabel('Seats available').fill('20');
  await formDialog.getByRole('button', { name: 'Create event' }).click();

  const card = page.getByRole('article').filter({ hasText: code });
  await expect(card).toBeVisible();
  await expect(card.getByText('20 of 20 seats available')).toBeVisible();

  await card.getByRole('button', { name: 'Add seats' }).click();
  const seatsDialog = page.getByRole('dialog', { name: 'Add seats' });
  await seatsDialog.getByLabel('Seats to add').fill('5');
  await seatsDialog.getByRole('button', { name: 'Add seats' }).click();
  await expect(card.getByText('25 of 25 seats available')).toBeVisible();

  await card.getByRole('button', { name: 'Edit' }).click();
  const editDialog = page.getByRole('dialog', { name: 'Edit event' });
  await editDialog.getByLabel('Name').fill('Crafted UI Night — Updated');
  await editDialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { name: 'Crafted UI Night — Updated' })).toBeVisible();

  await card.getByRole('button', { name: 'Delete' }).click();
  const deleteDialog = page.getByRole('dialog', { name: 'Delete event' });
  await deleteDialog.getByRole('button', { name: 'Delete event' }).click();
  await expect(page.getByText(code)).toHaveCount(0);
});
