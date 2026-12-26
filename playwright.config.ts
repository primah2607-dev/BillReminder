import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  use: {
    ...devices['Pixel 7'],
    locale: 'en-US',
    viewport: { width: 320, height: 720 },
    baseURL: 'http://127.0.0.1:4173',
    channel: process.env.BILLREMINDER_BROWSER || undefined,
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
  },
});
