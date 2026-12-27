import { expect, test } from '@playwright/test';
import { openDemo, SCREENS, show } from './helpers';

for (const [width, height] of [[390, 664], [320, 568]] as const) {
  test(`keyboard focus stays visible at ${width} x ${height}`, async ({ page }) => {
    await openDemo(page);
    await page.setViewportSize({ width, height });
    for (const s of SCREENS) {
      await show(page, s);
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      const count = await page.locator('a, button:enabled, input').count();
      for (let i = 0; i < count; i++) {
        await page.keyboard.press('Tab');
        const covered = await page.evaluate(() => {
          const e = document.activeElement as HTMLElement;
          if (e === document.body) return null;
          const r = e.getBoundingClientRect();
          const target = e.closest('label') ?? e;
          const seen = [r.top + 6, r.bottom - 6].every((y) => target.contains(document.elementFromPoint(r.left + r.width / 2, y)));
          return seen ? null : `${e.textContent || e.id} at ${r.top}-${r.bottom}`;
        });
        expect(covered, s[0]).toBeNull();
      }
    }
  });
}

test('Back restores the scroll position', async ({ page }) => {
  await openDemo(page);
  await page.setViewportSize({ width: 390, height: 560 });
  for (const [path, heading, item] of [['/cook', 'What can I cook?', /Lemon chicken/], ['/week', 'Your week', /Sun/]] as const) {
    await show(page, [path, heading]);
    // The app records the position on the scroll event, one frame after the scroll itself.
    await page.evaluate(() => new Promise((done) => {
      window.addEventListener('scroll', () => requestAnimationFrame(done), { once: true });
      window.scrollTo(0, 150);
    }));
    await page.getByRole('link', { name: item }).evaluate((e: HTMLElement) => e.click());
    await expect(page.getByRole('button', { name: 'Back' })).toBeVisible();
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await page.getByRole('button', { name: 'Back' }).click();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(150);
  }
});

test('week arrows keep keyboard focus', async ({ page }) => {
  await openDemo(page);
  await show(page, ['/week', 'Your week']);
  await page.getByRole('link', { name: 'Previous week' }).focus();
  for (const title of ['Week of 7 Dec', 'Week of 30 Nov']) {
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Previous week' })).toBeFocused();
  }
});

test('a double click on Save goes back once', async ({ page }) => {
  await openDemo(page);
  await show(page, ['/week', 'Your week']);
  await page.getByRole('link', { name: /Fri/ }).click();
  await page.getByRole('link', { name: 'Hold points' }).click();
  await page.getByRole('button', { name: 'Save' }).evaluate((b: HTMLElement) => { b.click(); b.click(); });
  await expect(page.getByRole('heading', { name: 'Friday' })).toBeVisible();
  await expect(page.getByText('1 point held')).toBeVisible();
});

test('Back stays in the app after a recipe form opened directly', async ({ page }) => {
  await page.goto('./#/recipe/new');
  await page.getByLabel('Name').fill('Egg rice');
  await page.getByLabel('Ingredients, separated by commas').fill('eggs, rice');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByRole('heading', { name: 'This week' })).toBeVisible();
});
