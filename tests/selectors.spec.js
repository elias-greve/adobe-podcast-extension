// @ts-check
const { test, expect } = require('@playwright/test');
const path = require('path');

/**
 * DOM Selector Validation Tests for Adobe Podcast Extension
 *
 * These tests verify that the selectors used by the extension
 * still exist on the Adobe Podcast website.
 *
 * REQUIREMENTS:
 * - Valid auth state in .auth/state.json (run: npm run auth:setup)
 * - Test audio file in tests/fixtures/test-audio.wav
 */

const TEST_AUDIO_PATH = path.join(__dirname, 'fixtures/test-audio.wav');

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

  // Audio item in the list
  audioItem: '[data-testid="track-list-container"] > div',
};

/**
 * Upload a test audio file to Adobe Podcast
 */
async function uploadTestAudio(page) {
  // Look for file input or drop zone
  const fileInput = page.locator('input[type="file"]');

  if (await fileInput.count() > 0) {
    await fileInput.setInputFiles(TEST_AUDIO_PATH);
    console.log('Uploaded test audio via file input');
  } else {
    // Try drag and drop approach - find the drop zone
    const dropZone = page.locator('[data-testid*="drop"], [data-testid*="upload"], .dropzone').first();

    if (await dropZone.count() > 0) {
      // Create a file chooser promise before clicking
      const [fileChooser] = await Promise.all([
        page.waitForEvent('filechooser'),
        dropZone.click()
      ]);
      await fileChooser.setFiles(TEST_AUDIO_PATH);
      console.log('Uploaded test audio via drop zone');
    } else {
      console.log('WARNING: Could not find file upload element');
      return false;
    }
  }

  // Wait for upload to complete - look for the audio item to appear
  console.log('Waiting for audio item to appear...');
  await page.waitForSelector(SELECTORS.audioItem, { timeout: 60000 }).catch(() => {
    console.log('WARNING: Audio item did not appear after upload');
  });

  // Wait for processing to complete - the sliders should appear
  console.log('Waiting for audio processing (up to 30 seconds)...');
  await page.waitForSelector(SELECTORS.sliderClass, { timeout: 30000 }).catch(() => {
    console.log('INFO: Sliders did not appear yet (audio may still be processing)');
  });

  return true;
}

/**
 * Click on an audio item to select it and show sliders
 */
async function selectAudioItem(page) {
  const audioItems = page.locator(SELECTORS.audioItem);
  const count = await audioItems.count();

  if (count > 0) {
    await audioItems.first().click();
    console.log('Selected first audio item');
    await page.waitForTimeout(1000);
    return true;
  }
  return false;
}

test.describe('Adobe Podcast DOM Structure', () => {

  test.beforeEach(async ({ page }) => {
    // Navigate to the enhance page
    await page.goto('/enhance', { waitUntil: 'networkidle' });

    // Wait for the app to hydrate (React needs time to render)
    await page.waitForTimeout(3000);
  });

  test('page loads successfully', async ({ page }) => {
    // Just verify we got a page with a title (not blank)
    const title = await page.title();
    expect(title.length).toBeGreaterThan(0);
  });

  test('authenticated and track list container exists', async ({ page }) => {
    // The track-list-container only appears when logged in
    // First try to upload audio if none exists - this ensures the container appears
    let audioItems = await page.locator(SELECTORS.audioItem).count();
    if (audioItems === 0) {
      console.log('No audio items found, attempting upload...');
      await uploadTestAudio(page);
    }

    const trackList = page.locator(SELECTORS.audioList);
    const count = await trackList.count();

    if (count === 0) {
      // Check if we're on a login page instead
      const loginIndicators = await page.locator('input[type="email"], input[type="password"], [data-testid*="login"], [data-testid*="sign"]').count();

      if (loginIndicators > 0) {
        throw new Error(
          'AUTH EXPIRED: Not logged in. Run "npm run auth:setup" to refresh credentials, ' +
          'then update the PLAYWRIGHT_AUTH_STATE secret in GitHub.'
        );
      }

      // Capture what's on the page for debugging
      const debugInfo = await page.evaluate(() => ({
        url: window.location.href,
        title: document.title,
        testIds: Array.from(document.querySelectorAll('[data-testid]'))
          .slice(0, 10)
          .map(el => el.getAttribute('data-testid')),
        bodyText: document.body.innerText.slice(0, 500)
      }));

      throw new Error(
        `SELECTOR BROKEN: ${SELECTORS.audioList} not found.\n` +
        `Current URL: ${debugInfo.url}\n` +
        `Page title: ${debugInfo.title}\n` +
        `Found test IDs: ${debugInfo.testIds.join(', ') || 'none'}\n` +
        `Adobe may have changed their DOM structure.`
      );
    }

    expect(count).toBeGreaterThan(0);
    console.log('track-list-container found - authentication working');
  });

  test('can upload audio and audio item appears', async ({ page }) => {
    // Check if there's already an audio item
    let audioItems = await page.locator(SELECTORS.audioItem).count();

    if (audioItems === 0) {
      // Upload test audio
      const uploaded = await uploadTestAudio(page);
      if (!uploaded) {
        test.skip();
        return;
      }
    }

    // Verify audio item exists
    audioItems = await page.locator(SELECTORS.audioItem).count();
    console.log(`Audio items found: ${audioItems}`);
    expect(audioItems).toBeGreaterThan(0);
  });

  test('slider containers appear when audio is selected', async ({ page }) => {
    // Check if there's already an audio item, or upload one
    let audioItems = await page.locator(SELECTORS.audioItem).count();

    if (audioItems === 0) {
      await uploadTestAudio(page);
      audioItems = await page.locator(SELECTORS.audioItem).count();
    }

    if (audioItems === 0) {
      console.log('WARNING: No audio items available, skipping slider test');
      test.skip();
      return;
    }

    // Select the audio item
    await selectAudioItem(page);

    // Check for slider containers
    const speechContainer = await page.locator(SELECTORS.sliderContainer1).count();
    const bgContainer = await page.locator(SELECTORS.sliderContainer2).count();

    console.log(`speech-strength-container: ${speechContainer}`);
    console.log(`background-strength-container: ${bgContainer}`);

    // At least one slider should appear
    expect(speechContainer + bgContainer).toBeGreaterThan(0);
  });

  test('rc-slider elements appear when audio is selected', async ({ page }) => {
    // Check if there's already an audio item, or upload one
    let audioItems = await page.locator(SELECTORS.audioItem).count();

    if (audioItems === 0) {
      await uploadTestAudio(page);
      audioItems = await page.locator(SELECTORS.audioItem).count();
    }

    if (audioItems === 0) {
      console.log('WARNING: No audio items available, skipping rc-slider test');
      test.skip();
      return;
    }

    // Select the audio item
    await selectAudioItem(page);

    // Check for rc-slider
    const sliders = await page.locator(SELECTORS.sliderClass).count();
    console.log(`rc-slider elements: ${sliders}`);

    expect(sliders).toBeGreaterThan(0);
  });

  test('snapshot of available selectors for debugging', async ({ page }) => {
    // Try to select an audio item if available
    const audioItems = await page.locator(SELECTORS.audioItem).count();
    if (audioItems > 0) {
      await selectAudioItem(page);
    }

    const debugInfo = await page.evaluate(() => {
      return {
        url: window.location.href,
        title: document.title,
        buttons: document.querySelectorAll('button').length,
        inputs: document.querySelectorAll('input').length,
        dataTestIds: document.querySelectorAll('[data-testid]').length,
        ariaLabels: document.querySelectorAll('[aria-label]').length,

        testIdList: [...new Set(
          Array.from(document.querySelectorAll('[data-testid]'))
            .map(el => el.getAttribute('data-testid'))
        )],

        selectors: {
          trackListContainer: !!document.querySelector('[data-testid="track-list-container"]'),
          audioItems: document.querySelectorAll('[data-testid="track-list-container"] > div').length,
          speechStrength: !!document.querySelector('[data-testid="speech-strength-container"]'),
          backgroundStrength: !!document.querySelector('[data-testid="background-strength-container"]'),
          rcSlider: !!document.querySelector('.rc-slider'),
        }
      };
    });

    console.log('Page Debug Info:', JSON.stringify(debugInfo, null, 2));

    test.info().annotations.push({
      type: 'debug-info',
      description: JSON.stringify(debugInfo)
    });
  });
});
