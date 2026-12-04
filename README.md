# Adobe Podcast Automator

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Test DOM Selectors](https://github.com/elias-greve/adobe-podcast-extension/actions/workflows/test-selectors.yml/badge.svg)](https://github.com/elias-greve/adobe-podcast-extension/actions/workflows/test-selectors.yml)

A browser extension for Chrome and Firefox for batch processing audio files on Adobe Podcast Enhance.

**No APIs. No magic. Just DOM automation.**

<img src="screenshot.jpg" alt="Extension UI" width="400">

---

## What it does

Adobe Podcast Enhance is great, but processing many files manually is tedious. This extension automates the repetitive workflow:

1. Select file → Adjust sliders → Download → Delete → Repeat

It finds DOM elements on the page and dispatches synthetic events to control them programmatically. That's it.

---

## Install & Use

### Chrome

1. Clone this repo
2. Go to `chrome://extensions` → Enable Developer Mode → Load Unpacked
3. Navigate to [podcast.adobe.com/enhance](https://podcast.adobe.com/enhance)
4. Upload your files, set your levels, hit **Process All**

### Firefox

1. Clone this repo
2. Go to `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on…** → select `manifest.json`
3. If the extension does nothing on the Adobe page: open `about:addons` → **Adobe Podcast Automator** → **Permissions** and allow access to `podcast.adobe.com`
4. Navigate to [podcast.adobe.com/enhance](https://podcast.adobe.com/enhance) (reload the tab if it was already open)
5. Upload your files, set your levels, hit **Process All**

Temporary add-ons are removed when Firefox restarts, so repeat step 2 after each restart.

#### Permanent install (signed)

Firefox only installs signed add-ons permanently. You can sign your own copy for free as an *unlisted* add-on (not published on addons.mozilla.org):

1. Create API credentials in the [AMO Developer Hub](https://addons.mozilla.org/developers/addon/api/key/)
2. Export them and sign:
   ```bash
   export WEB_EXT_API_KEY=...
   export WEB_EXT_API_SECRET=...
   npx web-ext sign
   ```
3. Install the signed `.xpi` from `web-ext-artifacts/` via `about:addons` → ⚙️ → **Install Add-on From File…**

Each signing needs a new `version` in `manifest.json`.

---

## Disclaimer

This project is **not affiliated with, endorsed by, or sponsored by Adobe Inc.**

"Adobe" and "Adobe Podcast" are trademarks of Adobe Inc. This extension simply automates browser interactions on a publicly accessible website. It does not reverse-engineer any APIs or bypass any authentication.

Use at your own risk. Automating web interfaces may violate the site's Terms of Service.

---

## Permissions

**"Read your browsing history" (tabs)**
This extension needs to track the Adobe Podcast tab during batch processing. When downloads trigger new tabs to open, the extension must maintain its connection to the original tab to continue processing. This extension does not read, store, or transmit any browsing history.

**"Manage your downloads" (downloads)**
Required to detect when each enhanced audio file finishes downloading, so the extension can automatically proceed to the next file. The extension does not initiate downloads—it only monitors completion status.

---

## License

MIT - see [LICENSE](LICENSE)
