// Config for Mozilla's web-ext CLI (Firefox build/sign).
// API credentials are read from the WEB_EXT_API_KEY / WEB_EXT_API_SECRET
// environment variables. Never put them in this file.
export default {
  ignoreFiles: [
    "tests",
    "playwright.config.js",
    "package.json",
    "package-lock.json",
    "screenshot.jpg",
    "README.md",
    "web-ext-config.mjs",
    "playwright-report",
    "test-results",
    "web-ext-artifacts",
  ],
  sign: {
    channel: "unlisted",
  },
};
