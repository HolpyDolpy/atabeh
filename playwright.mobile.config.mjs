import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testMatch: 'mobile-room.e2e.spec.mjs',
  timeout: 45_000,
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000',
    locale: 'ar',
    colorScheme: 'light',
    trace: 'retain-on-failure'
  },
  projects: [
    { name: 'webkit-iphone-13', use: { ...devices['iPhone 13'] } },
    { name: 'webkit-iphone-15', use: { ...devices['iPhone 13'], viewport: { width: 393, height: 852 }, deviceScaleFactor: 3 } }
  ]
});

