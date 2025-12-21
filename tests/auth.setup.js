// @ts-check
const { chromium } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const AUTH_FILE = path.join(__dirname, '../.auth/state.json');

function waitForEnter(prompt) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  return new Promise(resolve => {
    rl.question(prompt, () => {
      rl.close();
      resolve();
    });
  });
}

/**
 * Interactive login script to capture authentication state.
 *
 * Run this locally:
 *   npm run auth:setup
 *
 * Then copy .auth/state.json content to GitHub secret PLAYWRIGHT_AUTH_STATE
 */
async function globalSetup() {
  // Ensure .auth directory exists
  const authDir = path.dirname(AUTH_FILE);
  if (!fs.existsSync(authDir)) {
    fs.mkdirSync(authDir, { recursive: true });
  }

  // Check if we have auth from environment (CI)
  if (process.env.PLAYWRIGHT_AUTH_STATE) {
    console.log('Using auth state from environment variable');
    fs.writeFileSync(AUTH_FILE, process.env.PLAYWRIGHT_AUTH_STATE);
    return;
  }

  console.log('');
  console.log('='.repeat(60));
  console.log('  ADOBE PODCAST AUTH SETUP');
  console.log('='.repeat(60));
  console.log('');
  console.log('A browser window will open. Please:');
  console.log('');
  console.log('  1. Log in to your Adobe account');
  console.log('  2. Wait until you see the Enhance page with the upload area');
  console.log('  3. Come back here and press ENTER');
  console.log('');
  console.log('DO NOT close the browser - come back here when done.');
  console.log('');

  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext();
  const page = await context.newPage();

  await page.goto('https://podcast.adobe.com/enhance');

  // Wait for user to manually confirm they're logged in
  await waitForEnter('Press ENTER when you are logged in and see the Enhance page... ');

  console.log('');
  console.log('Saving authentication state...');

  // Give it a moment to ensure all cookies are set
  await page.waitForTimeout(2000);

  // Save the authentication state
  await context.storageState({ path: AUTH_FILE });

  await browser.close();

  // Verify the auth state
  const state = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf-8'));
  const authCookies = state.cookies.filter(c =>
    c.name.includes('sid') || c.name.includes('token') || c.name.includes('auth')
  );

  console.log('');
  console.log('='.repeat(60));
  console.log(`  Auth state saved to: ${AUTH_FILE}`);
  console.log(`  Total cookies: ${state.cookies.length}`);
  console.log(`  Auth-related cookies: ${authCookies.length}`);
  console.log('='.repeat(60));
  console.log('');

  if (authCookies.length === 0) {
    console.log('WARNING: No authentication cookies found!');
    console.log('Make sure you were fully logged in before pressing Enter.');
    console.log('');
  } else {
    console.log('SUCCESS! Auth cookies captured.');
    console.log('');
    console.log('Next steps for GitHub Actions:');
    console.log('1. Copy the contents of .auth/state.json');
    console.log('2. Go to repo Settings > Secrets and variables > Actions');
    console.log('3. Create secret: PLAYWRIGHT_AUTH_STATE');
    console.log('4. Paste the JSON content');
    console.log('');
  }
}

module.exports = globalSetup;

// Allow running directly
if (require.main === module) {
  globalSetup().catch(console.error);
}
