import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:5174',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
      ? {
          executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
          args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
        }
      : {},
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npx tsx tests/e2e/prepare.ts && npm run seed && npm run dev:e2e',
    url: 'http://127.0.0.1:5174',
    reuseExistingServer: false,
    env: {
      PORT: '3002',
      API_PORT: '3002',
      VITE_PORT: '5174',
      DATABASE_PATH: './data/e2e.db',
      JWT_SECRET: 'isolated-e2e-only-secret-not-for-production',
      SEED_ADMIN_EMAIL: 'admin@encore.test',
      SEED_ADMIN_PASSWORD: 'E2eAdminPassword!',
    },
    timeout: 30_000,
  },
});
