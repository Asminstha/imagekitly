import { defineConfig, devices } from '@playwright/test';

/**
 * E2E tests run against the production build served by `vite preview` (or any URL via E2E_BASE_URL).
 * Run:  npm run build && npx playwright install chromium && npm run test:e2e
 */
const external = process.env.E2E_BASE_URL;
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 90_000,
  fullyParallel: false,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: external ?? 'http://localhost:4173', acceptDownloads: true, trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-chrome', use: { ...devices['Pixel 7'] }, grep: /@mobile/ },
  ],
  webServer: external ? undefined : { command: 'npm run preview -- --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: true, timeout: 60_000 },
});
