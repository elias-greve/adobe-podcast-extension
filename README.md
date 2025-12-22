# Adobe Podcast Automator

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Test DOM Selectors](https://github.com/elias-greve/adobe-podcast-extension/actions/workflows/test-selectors.yml/badge.svg)](https://github.com/elias-greve/adobe-podcast-extension/actions/workflows/test-selectors.yml)

A Chrome extension for batch processing audio files on Adobe Podcast Enhance.

**No APIs. No magic. Just DOM automation.**

<img src="screenshot.jpg" alt="Extension UI" width="400">

---

## What it does

Adobe Podcast Enhance is great, but processing many files manually is tedious. This extension automates the repetitive workflow:

1. Select file → Adjust sliders → Download → Delete → Repeat

It finds DOM elements on the page and dispatches synthetic events to control them programmatically. That's it.

---

## Install & Use

1. Clone this repo
2. Go to `chrome://extensions` → Enable Developer Mode → Load Unpacked
3. Navigate to [podcast.adobe.com/enhance](https://podcast.adobe.com/enhance)
4. Upload your files, set your levels, hit **Process All**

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
