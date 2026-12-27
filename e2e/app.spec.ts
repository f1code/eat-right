import { expect, test } from '@playwright/test';
import { openDemo, SCREENS, show } from './helpers';

test('works offline after one visit and calls no other origin', async ({ page, context, baseURL }) => {
  const requests: string[] = [];
  context.on('request', (r) => requests.push(r.url()));
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openDemo(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  for (const s of SCREENS) await show(page, s);

  await context.setOffline(true);
  await page.goto('./');
  await page.reload();
  await page.getByRole('link', { name: 'Log a meal' }).click();
  await page.getByRole('button', { name: /^Treat/ }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('6 spent')).toBeVisible();
  await page.reload();
  await expect(page.getByText('6 spent')).toBeVisible();
  for (const s of SCREENS) await show(page, s);
  expect(await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family)))
    .toEqual(expect.arrayContaining(['Inter', 'Space Grotesk']));

  expect(requests.length).toBeGreaterThan(5);
  expect(requests.filter((u) => !u.startsWith(baseURL!) && !u.startsWith('blob:'))).toEqual([]);
  expect(errors).toEqual([]);
});

test('logs an on-plan meal in two taps', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('link', { name: 'Log a meal' }).tap();
  await page.getByRole('button', { name: 'Save' }).tap();
  await expect(page.getByRole('link', { name: /On plan/ })).toHaveCount(1);
});

test('copies the prompts to the real clipboard', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openDemo(page);
  await show(page, ['/settings', 'Settings']);
  await page.getByRole('button', { name: 'Copy to clipboard' }).click();
  for (const [path, heading, start, message] of [
    ['/log', 'Log a meal', 'I use a simple weekly', 'Copied. Paste it into your AI app and add a photo.'],
    ['/cook', 'What can I cook?', 'Help me decide', 'Copied with your kitchen list and points left. Paste it into your AI app.'],
    ['/recipe/demo-omelette', 'Spinach and feta omelette', 'How do I make Spinach', 'Copied. Paste it into your AI app.'],
  ] as const) {
    await show(page, [path, heading]);
    await page.getByRole('button', { name: /Ask my AI/ }).click();
    await expect(page.getByText(message, { exact: true })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(start);
  }
});

test('exports, erases and imports through real files', async ({ page }) => {
  await openDemo(page);
  await show(page, ['/settings', 'Settings']);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export backup' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('eat-right-backup-2026-12-17.json');
  await page.getByRole('button', { name: 'Erase all data' }).click();
  await page.getByRole('button', { name: 'Yes' }).click();
  await page.getByRole('button', { name: 'Yes' }).click();
  await expect(page.getByText('All data erased')).toBeVisible();
  await show(page, ['/', 'This week']);
  await expect(page.getByText('0 spent')).toBeVisible();
  await show(page, ['/settings', 'Settings']);
  await page.getByLabel('Import backup').setInputFiles(await file.path());
  await page.getByRole('button', { name: 'Yes' }).click();
  await show(page, ['/', 'This week']);
  await expect(page.getByText('3 held for Saturday')).toBeVisible();
});

test('every screen: 44px targets, nothing clipped, no figures for food', async ({ page }) => {
  await openDemo(page);
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    for (const s of SCREENS) {
      await show(page, s);
      const found = await page.evaluate(() => {
        const visible = [...document.querySelectorAll<HTMLElement>('#root *')].filter((e) => e.getClientRects().length);
        const name = (e: HTMLElement) => `${e.tagName}.${e.className} "${e.textContent?.slice(0, 30)}"`;
        return {
          small: visible.filter((e) => e.matches('a, button, input') && e.getBoundingClientRect().height < 44).map(name),
          outside: visible.filter((e) => { const r = e.getBoundingClientRect(); return r.left < -0.5 || r.right > innerWidth + 0.5; }).map(name),
          clipped: visible.filter((e) => e.matches('button, a, span, h1, h2, h3, p') && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map(name),
          text: document.body.innerText,
        };
      });
      expect(found, `${s[0]} at ${width}`).toMatchObject({ small: [], outside: [], clipped: [] });
      expect(found.text).not.toMatch(/calor|kcal|\bgrams?\b|\d ?g\b|macro|protein|\bcarbs?\b/i);
      expect(found.text).not.toMatch(/\b(bad|cheat|failed|streak|warning)\b/i);
    }
  }
});

test('manifest and icons', async ({ page, request }) => {
  await page.goto('./');
  const manifest = await (await request.get('./manifest.webmanifest')).json();
  expect(manifest).toMatchObject({ name: 'Eat Right', short_name: 'Eat Right', display: 'standalone', start_url: './', scope: './', theme_color: '#F3F4EF', background_color: '#F3F4EF' });
  for (const [src, size] of [...manifest.icons.map((i: { src: string; sizes: string }) => [i.src, parseInt(i.sizes)]), ['apple-touch-icon.png', 180]]) {
    expect(await page.evaluate(async (url) => { const i = new Image(); i.src = url; await i.decode(); return [i.width, i.height]; }, src)).toEqual([size, size]);
  }
});
