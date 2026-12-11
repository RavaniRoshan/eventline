import { expect, test } from '@playwright/test';

import { registerViaUi } from './helpers.js';

test('the catalogue is usable without horizontal overflow on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await registerViaUi(page, `e2e-mobile-${Date.now()}@example.com`);

  await expect(page.getByRole('heading', { name: 'Upcoming events' })).toBeVisible();
  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(hasOverflow).toBe(false);
  await page.screenshot({ path: 'docs/screenshots/events-mobile.png', fullPage: true });
});
