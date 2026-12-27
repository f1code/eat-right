import { expect, type Page } from '@playwright/test';

export async function openDemo(page: Page, now = '2026-12-17T18:00:00+01:00') {
  await page.clock.setFixedTime(new Date(now));
  await page.goto('./#/settings');
  await page.getByLabel('Import backup').setInputFiles('e2e/demo-backup.json');
  await page.getByRole('button', { name: 'Yes' }).click();
  await expect(page.getByText('Backup restored')).toBeVisible();
  // A full load, so history and toasts start clean.
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'This week' })).toBeVisible();
}

export const SCREENS: [path: string, ready: string][] = [
  ['/', 'This week'], ['/log', 'Log a meal'], ['/log/demo-9', 'Edit meal'], ['/week', 'Your week'], ['/week/2026-12-07', 'Week of 7 Dec'],
  ['/day/2026-12-15', 'Tuesday'], ['/day/2026-12-17', 'Thursday'], ['/day/2026-12-19', 'Saturday'], ['/hold', 'Hold points'],
  ['/cook', 'What can I cook?'], ['/cook?show=worth-it', 'What can I cook?'], ['/recipe/starter%3Achicken-rice-bowl', 'Chicken rice bowl'],
  ['/recipe/demo-omelette', 'Spinach and feta omelette'], ['/recipe/new', 'Add your own'], ['/recipe/demo-omelette/edit', 'Edit recipe'],
  ['/settings', 'Settings'],
];

export async function show(page: Page, [path, heading]: [string, string]) {
  await page.goto(`./#${path}`);
  await expect(page.getByRole('heading', { name: heading, exact: true, level: 1 })).toBeVisible();
}
