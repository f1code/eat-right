import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join } from 'node:path';

const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };

test('a new version shows after a reload, with the tab left open', async ({ page }) => {
  let updated = false;
  const server = createServer(async (request, response) => {
    const path = new URL(request.url!, 'http://x').pathname.replace(/\/$/, '/index.html');
    try {
      let body: Buffer | string = await readFile(join('dist', path));
      if (updated && path === '/index.html') body = body.toString().replace('<title>Eat Right', '<title>Next version');
      if (updated && path === '/sw.js') body = body.toString().replace(/(index\.html",\s*revision:\s*"|revision:\s*"(?=[^"]*",\s*url:\s*"index\.html))/, '$1next');
      response.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(body);
    } catch {
      response.writeHead(404).end();
    }
  }).listen(0);
  try {
    await page.goto(`http://localhost:${(server.address() as AddressInfo).port}/`);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await expect(page).toHaveTitle('Eat Right');
    updated = true;
    await expect(async () => {
      await page.reload();
      await expect(page).toHaveTitle('Next version', { timeout: 500 });
    }).toPass({ timeout: 8000 });
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
