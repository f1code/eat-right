import { expect, test, type Page } from '@playwright/test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openDemo, show } from './helpers';

const root = fileURLToPath(new URL('..', import.meta.url));
const TOLERANCE = 2;

interface Item { kind: 'text' | 'box'; text: string; x: number; y: number; w: number; h: number; style: string }

/** Every run of text and every painted box inside `selector`, relative to its corner. */
const measure = (page: Page, selector: string) => page.evaluate((sel): Item[] => {
  const frame = document.querySelector<HTMLElement>(sel)!;
  // React splits "5 free" into two text nodes.
  frame.normalize();
  const o = frame.getBoundingClientRect();
  const items: Item[] = [];
  const at = (r: DOMRect) => ({ x: r.x - o.x, y: r.y - o.y, w: r.width, h: r.height });
  const walker = document.createTreeWalker(frame, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (!node.textContent!.trim() || node.parentElement!.closest('datalist')) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const c = getComputedStyle(node.parentElement!);
    items.push({ kind: 'text', text: node.textContent!.trim(), ...at(range.getBoundingClientRect()),
      style: [c.fontFamily.split(',')[0]!.replace(/"/g, ''), c.fontSize, c.fontWeight, c.color].join(' ') });
  }
  for (const e of frame.querySelectorAll('*')) {
    const c = getComputedStyle(e);
    const border = c.borderTopWidth !== '0px' ? `${c.borderTopWidth} ${c.borderTopStyle} ${c.borderTopColor}` : '';
    if (c.backgroundColor === 'rgba(0, 0, 0, 0)' && !border) continue;
    items.push({ kind: 'box', text: '', ...at(e.getBoundingClientRect()), style: [c.backgroundColor, border, c.borderTopLeftRadius].join(' | ') });
  }
  return items;
}, selector);

const screens = [
  { id: 'today', path: '/', heading: 'This week', skip: () => false },
  { id: 'week', path: '/week', heading: 'Your week', skip: () => false },
  // The name chips follow the 60-day rule, so they hold other names than the sample.
  { id: 'log', path: '/log', heading: 'Log a meal', skip: (i: Item) => i.y > 610 && i.y < 657 && i.x > 15 },
  // More recipes than the reference push the button below the third card down.
  { id: 'cook', path: '/cook', heading: 'What can I cook?', skip: (i: Item) => i.y > 560 && i.y < 779 },
];

for (const { id, path, heading, skip } of screens) {
  test(`${id} matches the design reference`, async ({ page, context }, info) => {
    await openDemo(page);
    await show(page, [path, heading]);
    if (id === 'log') await page.getByRole('button', { name: /^Treat/ }).click();
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    const app = await measure(page, '.screen');
    await page.screenshot({ path: info.outputPath(`${id}-app.png`) });

    const reference = await context.newPage();
    await reference.setViewportSize({ width: 1800, height: 1000 });
    await reference.route('https://cdn.jsdelivr.net/npm/**', (route) =>
      route.fulfill({ path: `${root}node_modules/${new URL(route.request().url()).pathname.replace('/npm/', '')}`, headers: { 'access-control-allow-origin': '*' } }));
    await reference.goto(pathToFileURL(`${root}docs/specs/design-reference.html`).href);
    await reference.evaluate(() => document.fonts.ready);
    await reference.locator(`#${id} .frame-body`).screenshot({ path: info.outputPath(`${id}-reference.png`) });
    const expected = (await measure(reference, `#${id} .frame-body > div`)).filter((i) => !skip(i));

    const near = (a: Item, b: Item) => (['x', 'y', 'w', 'h'] as const).every((k) => Math.abs(a[k] - b[k]) <= TOLERANCE);
    const unmatched = expected.filter((e) => !app.some((a) => a.kind === e.kind && a.text === e.text && a.style === e.style && near(a, e)));
    expect(expected.length).toBeGreaterThan(20);
    const line = (i: Item) => `${i.kind} "${i.text}" x${i.x} y${i.y} w${i.w} h${i.h} ${i.style}`;
    const closest = (e: Item) => app.filter((a) => a.kind === e.kind && a.text === e.text)
      .sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))[0];
    expect(unmatched.map((e) => { const c = closest(e); return `${line(e)}  APP: ${c ? line(c) : 'none'}`; })).toEqual([]);
  });
}
