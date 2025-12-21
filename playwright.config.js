// @ts-check
const { defineConfig, devices } = require('@playwright/test');
const path = require('path');

const authFile = path.join(__dirname, '.auth/state.json');

module.exports = defineConfig({
  testDir: './tests',
  testIgnore: ['**/auth.setup.js'],
  timeout: 60000,
  expect: {
    timeout: 10000
  },
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'https://podcast.adobe.com',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    storageState: authFile,
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Run in headed mode to avoid headless detection
        headless: false,
        launchOptions: {
          args: [
            '--disable-blink-features=AutomationControlled',
          ],
        },
      },
    },
  ],
});