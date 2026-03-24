// Background Service Worker - runs independently of popup

// State
let isProcessing = false;
let shouldStop = false;
let currentTabId = null;

// Timing configuration
const DELAYS = {
  afterSelect: 500,
  downloadTimeout: 120000,
  deleteCheckInterval: 300,
  deleteTimeout: 10000,
};

// Helper: sleep
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Send message to content script
async function sendToContent(tabId, action, data = {}) {
  try {
    return await chrome.tabs.sendMessage(tabId, { action, ...data });
  } catch (error) {
    console.error("[Background] Content script error:", error);
    return null;
  }
}

// Broadcast status to popup (if open)
function broadcastStatus(status) {
  chrome.runtime.sendMessage({ type: "status", ...status }).catch(() => {
    // Popup not open, ignore
  });
}

// Wait for download to complete
function waitForDownload(timeout = DELAYS.downloadTimeout) {
  return new Promise((resolve) => {
    let resolved = false;

    const timeoutId = setTimeout(() => {
      if (!resolved) {
        resolved = true;
        chrome.downloads.onChanged.removeListener(onChanged);
        resolve({ success: true, timedOut: true });
      }
    }, timeout);

    const onChanged = (delta) => {
      if (delta.state) {
        if (delta.state.current === "complete") {
          if (!resolved) {
            resolved = true;
            clearTimeout(timeoutId);
            chrome.downloads.onChanged.removeListener(onChanged);
            resolve({ success: true });
          }
        } else if (delta.state.current === "interrupted") {
          if (!resolved) {
            resolved = true;
            clearTimeout(timeoutId);
            chrome.downloads.onChanged.removeListener(onChanged);
            resolve({ success: false, error: "Download interrupted" });
          }
        }
      }
    };

    chrome.downloads.onChanged.addListener(onChanged);
  });
}

// Wait for file count to decrease
async function waitForFileDeleted(tabId, previousCount) {
  const startTime = Date.now();

  while (Date.now() - startTime < DELAYS.deleteTimeout) {
    const response = await sendToContent(tabId, "scan");
    if (response && response.success && response.count < previousCount) {
      return { success: true, newCount: response.count };
    }
    await sleep(DELAYS.deleteCheckInterval);
  }

  return { success: false, error: "Delete timeout" };
}

// Main processing function
async function processAll(tabId, slider1, slider2, slider3) {
  if (isProcessing) {
    broadcastStatus({ state: "error", message: "Already processing" });
    return;
  }

  isProcessing = true;
  shouldStop = false;
  currentTabId = tabId;

  // First scan
  const scanResponse = await sendToContent(tabId, "scan");
  if (!scanResponse || !scanResponse.success || scanResponse.count === 0) {
    broadcastStatus({
      state: "idle",
      message: "No files to process",
      count: 0,
    });
    isProcessing = false;
    return;
  }

  const totalFiles = scanResponse.count;
  let currentCount = totalFiles;
  let processed = 0;

  broadcastStatus({
    state: "working",
    message: `Starting ${totalFiles} file(s)...`,
    count: currentCount,
    processed,
    total: totalFiles,
  });

  while (!shouldStop && currentCount > 0) {
    processed++;
    broadcastStatus({
      state: "working",
      message: `Processing ${processed}/${totalFiles}`,
      count: currentCount,
      processed,
      total: totalFiles,
    });

    // Step 1: Select
    const selectResponse = await sendToContent(tabId, "selectNext");
    if (!selectResponse || !selectResponse.success) {
      if (selectResponse?.noMore) break;
      broadcastStatus({ state: "error", message: "Failed to select file" });
      break;
    }
    await sleep(DELAYS.afterSelect);
    if (shouldStop) break;

    // Step 2: Set sliders
    await sendToContent(tabId, "setSliders", {
      value1: slider1,
      value2: slider2,
      value3: slider3,
    });
    if (shouldStop) break;

    // Step 3: Download
    broadcastStatus({
      state: "working",
      message: `Downloading ${processed}/${totalFiles}`,
      count: currentCount,
      processed,
      total: totalFiles,
    });
    const downloadPromise = waitForDownload();
    const downloadResponse = await sendToContent(tabId, "download");

    if (!downloadResponse || !downloadResponse.success) {
      broadcastStatus({
        state: "error",
        message: "Failed to trigger download",
      });
      break;
    }

    const downloadResult = await downloadPromise;
    if (!downloadResult.success) {
      broadcastStatus({ state: "error", message: "Download failed" });
      break;
    }
    if (shouldStop) break;

    // Step 4: Delete
    broadcastStatus({
      state: "working",
      message: `Deleting ${processed}/${totalFiles}`,
      count: currentCount,
      processed,
      total: totalFiles,
    });
    const deleteResponse = await sendToContent(tabId, "delete");
    if (!deleteResponse || !deleteResponse.success) {
      broadcastStatus({ state: "error", message: "Failed to delete" });
      break;
    }

    const deleteResult = await waitForFileDeleted(tabId, currentCount);
    if (!deleteResult.success) {
      broadcastStatus({ state: "error", message: "Delete timeout" });
      break;
    }
    currentCount = deleteResult.newCount;
  }

  isProcessing = false;

  if (shouldStop) {
    broadcastStatus({
      state: "stopped",
      message: `Stopped. Processed ${processed} file(s).`,
      count: currentCount,
      processed,
      total: totalFiles,
    });
  } else {
    broadcastStatus({
      state: "done",
      message: `Done! Processed ${processed} file(s).`,
      count: 0,
      processed,
      total: totalFiles,
    });
  }
}

// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === "startProcessing") {
    processAll(
      request.tabId,
      request.slider1,
      request.slider2,
      request.slider3,
    );
    sendResponse({ success: true });
  } else if (request.type === "stop") {
    shouldStop = true;
    sendResponse({ success: true });
  } else if (request.type === "getStatus") {
    sendResponse({ isProcessing, shouldStop });
  }
  return true;
});

console.log("[Background] Service worker started");
