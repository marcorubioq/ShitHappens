import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  // CI renders on the CPU. Two games at once drop to about 3 FPS, and below
  // 7.5 FPS the simulation runs in slow motion, which breaks timed checks.
  ...(process.env.CI ? { workers: 1 } : {}),
  use: {
    baseURL: 'http://127.0.0.1:4173',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    // Same page size with a sixteenth of the pixels to draw.
    ...(process.env.CI ? { deviceScaleFactor: 0.25 } : {}),
  },
  webServer: [
    {
      command: 'npm run signal',
      url: 'http://127.0.0.1:8787/health',
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'npm run preview',
      url: 'http://127.0.0.1:4173',
      reuseExistingServer: !process.env.CI,
    },
  ],
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
