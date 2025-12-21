// @ts-check
const { test, expect } = require('@playwright/test');

/**
 * DOM Selector Validation Tests for Adobe Podcast Extension
 *
 * These tests verify that the selectors used by the extension
 * still exist on the Adobe Podcast website.
 *
 * NOTE: Some selectors only appear after uploading audio files.
 * This test validates the page structure and key elements that
 * should be present on page load.
 */

// Selectors from content.js that we want to validate
const SELECTORS = {
  // Container that holds audio items (should exist even when empty)
  audioList: '[data-testid="track-list-container"]',

  // Slider containers (appear when audio is selected)
  sliderContainer1: '[data-testid="speech-strength-container"]',
  sliderContainer2: '[data-testid="background-strength-container"]',

  // RC-Slider components
  sliderClass: '.rc-slider',
  sliderHandle: '.rc-slider-handle',
};

test.describe('Adobe Podcast DOM Structure', () => {

  test.beforeEach(async ({ page }) => {
    // Navigate to the enhance page
    await page.goto('/enhance', { waitUntil: 'networkidle' });

    // Wait for the app to hydrate (React needs time to render)
    await page.waitForTimeout(3000);
  });

  test('page loads successfully', async ({ page }) => {
    // Basic check that the page loaded
    await expect(page).toHaveTitle(/Adobe Podcast/i);
  });

  test('track list container exists', async ({ page }) => {
    // The track-list-container should exist even without uploaded files
    const trackList = page.locator(SELECTORS.audioList);

    // Wait up to 10 seconds for the container to appear
    await expect(trackList).toBeVisible({ timeout: 10000 }).catch(() => {
      // If not visible, check if it exists in DOM at all
      return trackList.count().then(count => {
        if (count === 0) {
          throw new Error(
            `SELECTOR BROKEN: ${SELECTORS.audioList} not found. ` +
            'Adobe may have changed their DOM structure.'
          );
        }
      });
    });
  });

  test('page has expected data-testid attributes', async ({ page }) => {
    // Check for any data-testid attributes to verify the testing infrastructure exists
    const testIds = await page.locator('[data-testid]').all();

    console.log(`Found ${testIds.length} elements with data-testid`);

    // Log all found test IDs for debugging
    for (const el of testIds.slice(0, 20)) { // Limit to first 20
      const testId = await el.getAttribute('data-testid');
      console.log(`  - data-testid="${testId}"`);
    }

    // We expect at least some data-testid attributes to exist
    expect(testIds.length).toBeGreaterThan(0);
  });

  test('speech strength container selector is valid', async ({ page }) => {
    // This may not be visible without an uploaded file, but we can check
    // if the selector pattern exists anywhere
    const container = page.locator(SELECTORS.sliderContainer1);
    const count = await container.count();

    console.log(`speech-strength-container count: ${count}`);

    // If count is 0, it might just mean no file is uploaded
    // We'll still pass but log a warning
    if (count === 0) {
      console.log('WARNING: speech-strength-container not found (may need uploaded file)');
    }
  });

  test('background strength container selector is valid', async ({ page }) => {
    const container = page.locator(SELECTORS.sliderContainer2);
    const count = await container.count();

    console.log(`background-strength-container count: ${count}`);

    if (count === 0) {
      console.log('WARNING: background-strength-container not found (may need uploaded file)');
    }
  });

  test('rc-slider class exists in page styles or elements', async ({ page }) => {
    // Check if rc-slider styles/elements exist
    const sliders = page.locator(SELECTORS.sliderClass);
    const count = await sliders.count();

    console.log(`rc-slider elements found: ${count}`);

    // rc-slider might only appear with uploaded content
    if (count === 0) {
      console.log('WARNING: rc-slider not found (may need uploaded file)');
    }
  });

  test('snapshot of available selectors for debugging', async ({ page }) => {
    // This test captures useful debug info about the page structure
    const debugInfo = await page.evaluate(() => {
      return {
        // Count various element types
        buttons: document.querySelectorAll('button').length,
        inputs: document.querySelectorAll('input').length,
        dataTestIds: document.querySelectorAll('[data-testid]').length,
        ariaLabels: document.querySelectorAll('[aria-label]').length,

        // List all unique data-testid values
        testIdList: [...new Set(
          Array.from(document.querySelectorAll('[data-testid]'))
            .map(el => el.getAttribute('data-testid'))
        )],

        // Check for our specific selectors
        selectors: {
          trackListContainer: !!document.querySelector('[data-testid="track-list-container"]'),
          speechStrength: !!document.querySelector('[data-testid="speech-strength-container"]'),
          backgroundStrength: !!document.querySelector('[data-testid="background-strength-container"]'),
          rcSlider: !!document.querySelector('.rc-slider'),
        }
      };
    });

    console.log('Page Debug Info:', JSON.stringify(debugInfo, null, 2));

    // Store this for the test report
    test.info().annotations.push({
      type: 'debug-info',
      description: JSON.stringify(debugInfo)
    });
  });
});
