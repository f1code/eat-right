import { expect, test } from '@playwright/test';
import { openDemo, show } from './helpers';

test.use({ locale: 'en-US' });

test('Sunday week start and US dates last through a reload', async ({ page }) => {
  await openDemo(page);
  await show(page, ['/settings', 'Settings']);
  await page.getByRole('button', { name: 'Sunday' }).click();
  await expect(page.getByRole('button', { name: 'Sunday', pressed: true })).toBeVisible();
  await page.reload();
  await show(page, ['/week', 'Your week']);
  await expect(page.getByText('Resets Sunday')).toBeVisible();
  await expect(page.locator('.weekday')).toHaveText(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
  await page.getByRole('link', { name: 'Previous week' }).click();
  await expect(page.getByRole('heading', { name: 'Week of Dec 6' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Previous week' })).toBeFocused();
});
