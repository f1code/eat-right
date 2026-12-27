import { expect, test } from '@playwright/test';
import { openDemo, show } from './helpers';

// iPhone Safari with its bars, the smallest common case, and the installed app.
for (const [width, height] of [[393, 703], [390, 664], [393, 759]] as const) {
  test(`Log fits above Save at ${width} x ${height}`, async ({ page }, info) => {
    await openDemo(page);
    await page.setViewportSize({ width, height });
    await show(page, ['/log', 'Log a meal']);
    await expect(page.locator('.recent')).toBeVisible();
    await page.screenshot({ path: info.outputPath('log.png') });
    const box = async (selector: string) => (await page.locator(selector).boundingBox())!;
    const [recent, foot, ask, slots, level] = [await box('.recent'), await box('.form-foot'), await box('.log-levels .link'), await box('.slots'), await box('.level >> nth=0')];
    expect(recent.y + recent.height).toBeLessThanOrEqual(foot.y);
    expect(ask.y).toBeGreaterThanOrEqual(slots.y + slots.height);
    expect(ask.y + ask.height).toBeLessThanOrEqual(level.y);
  });
}
