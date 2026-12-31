import { defineConfig } from '@playwright/test';
import { env } from 'node:process';
const baseURL = 'http://127.0.0.1:4173';
export default defineConfig({
  testDir: './e2e',
  timeout: 45000,
  workers: 1,
  use: {
    baseURL,
    launchOptions: { executablePath: env.CHROMIUM_PATH || undefined },
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'npm --prefix ../backend run demo',
      env: { DEMO_ORIGIN: baseURL, DEMO_PORT: '5017' },
      url: 'http://127.0.0.1:5017/ready',
      timeout: 180000,
    },
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 4173 --strictPort',
      env: { VITE_API_URL: 'http://127.0.0.1:5017/api' },
      url: baseURL,
    },
  ],
  projects: [
    { name: 'desktop', use: { viewport: { width: 1366, height: 850 } } },
    { name: 'mobile', use: { viewport: { width: 375, height: 812 } } },
  ],
});
