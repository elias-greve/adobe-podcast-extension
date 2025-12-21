// @ts-check
const { chromium } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const AUTH_FILE = path.join(__dirname, '../.auth/state.json');

/**
 * Interactive login script to capture authentication state.
 *
 * Run this locally once:
 *   npx playwright test tests/auth.setup.js --headed
 *
 * Then copy .auth/state.json content to GitHub secret PLAYWRIGHT_AUTH_STATE
 */
async function globalSetup() {
  // Ensure .auth directory exists
  const authDir = path.dirname(AUTH_FILE);
  if (!fs.existsSync(authDir)) {
    fs.mkdirSync(authDir, { recursive: true });
  }

  // Check if we have auth from environment (CI) or need interactive login
  if (process.env.PLAYWRIGHT_AUTH_STATE) {
    console.log('Using auth state from environment variable');
    fs.writeFileSync(AUTH_FILE, process.env.PLAYWRIGHT_AUTH_STATE);
    return;
  }

  // Check if auth file already exists and is recent
  if (fs.existsSync(AUTH_FILE)) {
    const stats = fs.statSync(AUTH_FILE);
    const ageInDays = (Date.now() - stats.mtimeMs) / (1000 * 60 * 60 * 24);

    if (ageInDays < 7) {
      console.log('Using existing auth state (less than 7 days old)');
      return;
    }
  }

  console.log('No valid auth state found. Starting interactive login...');
  console.log('Please log in to Adobe Podcast in the browser window that opens.');
  console.log('After logging in and seeing the main page, close the browser.');

  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext();
  const page = await context.newPage();

  await page.goto('https://podcast.adobe.com/enhance');

  // Wait for user to login - detect when we reach the enhance page properly
  console.log('\nWaiting for login... (looking for track-list-container)');

  try {
    await page.waitForSelector('[data-testid="track-list-container"]', {
      timeout: 300000 // 5 minutes to login
    });
    console.log('Login successful! Saving auth state...');
  } catch (e) {
    console.log('Timeout waiting for login. Saving current state anyway...');
  }

  // Save the authentication state
  await context.storageState({ path: AUTH_FILE });

  await browser.close();

  console.log(`\nAuth state saved to: ${AUTH_FILE}`);
  console.log('\nTo use in GitHub Actions:');
  console.log('1. Copy the contents of .auth/state.json');
  console.log('2. Go to your repo Settings > Secrets > Actions');
  console.log('3. Create a new secret named PLAYWRIGHT_AUTH_STATE');
  console.log('4. Paste the JSON content as the value');
}

module.exports = globalSetup;

// Allow running directly
if (require.main === module) {
  globalSetup().catch(console.error);
}
