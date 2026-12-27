import { defineConfig } from '@playwright/test';

const url = 'http://localhost:4317/';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 4,
  forbidOnly: true,
  use: { baseURL: url, channel: 'chrome', viewport: { width: 390, height: 844 }, hasTouch: true, locale: 'en-GB', timezoneId: 'Europe/Paris' },
  webServer: { command: 'npx vite preview --port 4317 --strictPort', url },
});
