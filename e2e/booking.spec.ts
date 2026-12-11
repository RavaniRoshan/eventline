import { expect, test } from '@playwright/test';

import { registerViaUi } from './helpers.js';

test('a user registers, filters, books and cancels', async ({ page }) => {
  const email = `e2e-user-${Date.now()}@example.com`;
  await registerViaUi(page, email);

  await expect(page.getByRole('heading', { name: 'React Summit E2E' })).toBeVisible();
  await page.screenshot({ path: 'docs/screenshots/events-desktop.png', fullPage: true });

  await page.getByLabel('Search by name').fill('Jazz');
  await page.getByRole('button', { name: 'Apply filters' }).click();
  await expect(page).toHaveURL(/name=Jazz/);
  await expect(page.getByRole('heading', { name: 'Jazz Night E2E' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'React Summit E2E' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.getByRole('heading', { name: 'React Summit E2E' })).toBeVisible();

  const card = page
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: 'React Summit E2E' }) });
  await card.getByRole('button', { name: 'Book' }).click();
  const dialog = page.getByRole('dialog', { name: 'Book tickets' });
  await dialog.getByLabel('Number of tickets').fill('2');
  await page.screenshot({ path: 'docs/screenshots/book-dialog.png' });
  await dialog.getByRole('button', { name: 'Confirm booking' }).click();
  await expect(dialog.getByText('Booking confirmed')).toBeVisible();
  await dialog.getByRole('button', { name: 'Done' }).click();

  await page.getByRole('link', { name: 'My bookings' }).click();
  await expect(page.getByText('Confirmed', { exact: true })).toBeVisible();
  await page.screenshot({ path: 'docs/screenshots/my-bookings.png', fullPage: true });

  await page.getByRole('button', { name: 'Cancel booking' }).click();
  const cancelDialog = page.getByRole('dialog', { name: 'Cancel this booking?' });
  await cancelDialog.getByRole('button', { name: 'Yes, cancel booking' }).click();
  await expect(page.getByText('Cancelled', { exact: true })).toBeVisible();
});
