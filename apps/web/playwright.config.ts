import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  retries: 0,
  use: {
    baseURL: 'http://127.0.0.1:3000',
    headless: true,
  },
  webServer: [
    {
      command: 'npm --workspace=@campusos/api run start',
      url: 'http://127.0.0.1:4000/api/v1/health',
      reuseExistingServer: !process.env['CI'],
      timeout: 60_000,
    },
    {
      command: 'npm run start -- -H 127.0.0.1 -p 3000',
      url: 'http://127.0.0.1:3000',
      reuseExistingServer: !process.env['CI'],
      timeout: 60_000,
    },
  ],
});
