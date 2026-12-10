import { defineConfig, devices } from '@playwright/test';
import fs from 'fs';
const exe = process.env.PW_CHROMIUM ?? (fs.existsSync('/opt/pw-browsers/chromium') && fs.statSync('/opt/pw-browsers/chromium').isFile() ? '/opt/pw-browsers/chromium' : undefined);
export default defineConfig({
  testDir: './e2e', timeout: 90_000, retries: 0, workers: 1, reporter: 'list',
  use: { baseURL: process.env.BASE_URL ?? 'http://localhost:3100', trace: 'off', ...devices['Pixel 7'], launchOptions: { executablePath: exe, args: ['--no-sandbox'] } },
  webServer: process.env.BASE_URL ? undefined : { command: 'pnpm start -p 3100', url: 'http://localhost:3100/healthz', reuseExistingServer: true, timeout: 120_000, env: { PORT: '3100' } },
});
