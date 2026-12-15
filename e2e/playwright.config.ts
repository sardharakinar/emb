import { defineConfig, devices } from '@playwright/test';

const CI = !!process.env.CI;
const API = 'http://localhost:4000/api/v1';

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  retries: CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'flows', testMatch: /flows\/.*\.spec\.ts/, use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', testMatch: /responsive\.spec\.ts/, use: { ...devices['Pixel 7'] } },
    { name: 'tablet', testMatch: /responsive\.spec\.ts/, use: { ...devices['iPad Mini'], browserName: 'chromium' } },
    { name: 'desktop', testMatch: /responsive\.spec\.ts/, use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: [
    {
      command: 'node stack.mjs',
      url: `${API}/health`,
      reuseExistingServer: !CI,
      timeout: 240_000,
      stdout: 'pipe',
    },
    {
      command: 'node -e "require(\'node:fs\').rmSync(\'.next/cache\', { recursive: true, force: true })" && npm run build && npm run start -- --port 3000',
      cwd: '../web',
      url: 'http://localhost:3000/robots.txt',
      reuseExistingServer: !CI,
      timeout: 400_000,
      env: {
        API_URL: API,
        NEXT_PUBLIC_API_URL: API,
        NEXT_PUBLIC_SITE_URL: 'http://localhost:3000',
        INTERNAL_API_KEY: 'e2e-internal-key-abcdefghijklmnopqrstuvwxyz0123',
      },
    },
    {
      command: 'npx ng serve --port 4300',
      cwd: '../admin',
      url: 'http://localhost:4300',
      reuseExistingServer: !CI,
      timeout: 240_000,
    },
  ],
});
