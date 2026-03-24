// DOM Elements
const slider1 = document.getElementById("slider1");
const slider2 = document.getElementById("slider2");
const slider3 = document.getElementById("slider3");
const slider1Value = document.getElementById("slider1-value");
const slider2Value = document.getElementById("slider2-value");
const slider3Value = document.getElementById("slider3-value");
const statusBadge = document.getElementById("status-badge");
const statusText = document.getElementById("status-text");
const audioCount = document.getElementById("audio-count");
const btnScan = document.getElementById("btn-scan");
const btnProcessAll = document.getElementById("btn-process-all");
const btnProcess = document.getElementById("btn-process");
const btnStop = document.getElementById("btn-stop");
const btnDownload = document.getElementById("btn-download");
const btnDelete = document.getElementById("btn-delete");
const btnGetValues = document.getElementById("btn-get-values");
const logContainer = document.getElementById("log");

// Initialize
document.addEventListener("DOMContentLoaded", async () => {
  // Display version from manifest
  const manifest = chrome.runtime.getManifest();
  document.getElementById("version").textContent = "v" + manifest.version;

  // Load saved settings
  const saved = await chrome.storage.local.get([
    "slider1",
    "slider2",
    "slider3",
  ]);
  if (saved.slider1 !== undefined) {
    slider1.value = saved.slider1;
    slider1Value.textContent = saved.slider1 + "%";
  }
  if (saved.slider2 !== undefined) {
    slider2.value = saved.slider2;
    slider2Value.textContent = saved.slider2 + "%";
  }
  if (saved.slider3 !== undefined) {
    slider3.value = saved.slider3;
    slider3Value.textContent = saved.slider3 + "%";
  }

  // Initialize slider progress visuals
  slider1.style.setProperty("--progress", slider1.value + "%");
  slider2.style.setProperty("--progress", slider2.value + "%");
  slider3.style.setProperty("--progress", slider3.value + "%");

  // Check if already processing
  chrome.runtime.sendMessage({ type: "getStatus" }, (response) => {
    if (response && response.isProcessing) {
      setProcessingUI(true);
      setStatus("working", "Processing...");
    }
  });

  // Initial scan
  scanPage();
});

// Listen for status updates from background
chrome.runtime.onMessage.addListener((message) => {
  if (message.type === "status") {
    handleStatusUpdate(message);
  }
});

function handleStatusUpdate(status) {
  audioCount.textContent = status.count ?? "-";

  switch (status.state) {
    case "working":
      setStatus("working", status.message);
      break;
    case "done":
      setStatus("success", status.message);
      log(status.message, "success");
      setProcessingUI(false);
      scanPage();
      break;
    case "stopped":
      setStatus("idle", status.message);
      log(status.message, "warning");
      setProcessingUI(false);
      scanPage();
      break;
    case "error":
      setStatus("error", status.message);
      log(status.message, "error");
      setProcessingUI(false);
      break;
    case "idle":
      setStatus("idle", status.message);
      setProcessingUI(false);
      break;
  }
}

// Update slider visual progress
function updateSliderProgress(slider) {
  slider.style.setProperty("--progress", slider.value + "%");
}

// Slider event listeners
slider1.addEventListener("input", () => {
  slider1Value.textContent = slider1.value + "%";
  updateSliderProgress(slider1);
  chrome.storage.local.set({ slider1: parseInt(slider1.value) });
});

slider2.addEventListener("input", () => {
  slider2Value.textContent = slider2.value + "%";
  updateSliderProgress(slider2);
  chrome.storage.local.set({ slider2: parseInt(slider2.value) });
});

slider3.addEventListener("input", () => {
  slider3Value.textContent = slider3.value + "%";
  updateSliderProgress(slider3);
  chrome.storage.local.set({ slider3: parseInt(slider3.value) });
});

// Button event listeners
btnGetValues.addEventListener("click", getValuesFromPage);
btnScan.addEventListener("click", scanPage);
btnProcessAll.addEventListener("click", startProcessAll);
btnProcess.addEventListener("click", processNext);
btnStop.addEventListener("click", stopProcessing);
btnDownload.addEventListener("click", triggerDownload);
btnDelete.addEventListener("click", triggerDelete);

// Set status
function setStatus(status, text) {
  statusBadge.className = "status-badge status-" + status;
  statusText.textContent = text;
}

// Add log entry
function log(message, type = "info") {
  const entry = document.createElement("div");
  entry.className = "log-entry " + type;
  entry.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
  logContainer.appendChild(entry);
  logContainer.scrollTop = logContainer.scrollHeight;
}

// Get current slider values from the page
async function getValuesFromPage() {
  const response = await sendMessage("getSliders");

  if (response && response.success) {
    if (response.value1 !== undefined) {
      slider1.value = response.value1;
      slider1Value.textContent = response.value1 + "%";
      updateSliderProgress(slider1);
      chrome.storage.local.set({ slider1: response.value1 });
    }
    if (response.value2 !== undefined) {
      slider2.value = response.value2;
      slider2Value.textContent = response.value2 + "%";
      updateSliderProgress(slider2);
      chrome.storage.local.set({ slider2: response.value2 });
    }
    if (response.value3 !== undefined) {
      slider3.value = response.value3;
      slider3Value.textContent = response.value3 + "%";
      updateSliderProgress(slider3);
      chrome.storage.local.set({ slider3: response.value3 });
    }
    log("Slider values loaded from page", "success");
  } else {
    log(response?.error || "Failed to read slider values", "error");
  }
}

// Send message to content script
async function sendMessage(action, data = {}) {
  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    if (!tab) {
      log("No active tab found", "error");
      return null;
    }
    if (!tab.url.includes("podcast.adobe.com")) {
      setStatus("error", "Wrong page");
      log("Navigate to podcast.adobe.com/enhance first", "error");
      return null;
    }
    return await chrome.tabs.sendMessage(tab.id, { action, ...data });
  } catch (error) {
    log("Communication error: " + error.message, "error");
    return null;
  }
}

// Update UI for processing state
function setProcessingUI(processing) {
  btnProcessAll.disabled = processing;
  btnProcess.disabled = processing;
  btnScan.disabled = processing;
  btnStop.disabled = !processing;
  btnDownload.disabled = true;
  btnDelete.disabled = true;
  slider1.disabled = processing;
  slider2.disabled = processing;
  slider3.disabled = processing;
}

// Scan page for audio items
async function scanPage() {
  setStatus("working", "Scanning...");

  const response = await sendMessage("scan");

  if (response && response.success) {
    audioCount.textContent = response.count;
    setStatus("idle", "Ready");
    log(`Found ${response.count} audio file(s)`, "success");
    btnProcessAll.disabled = response.count === 0;
    btnProcess.disabled = response.count === 0;
  } else {
    audioCount.textContent = "-";
    setStatus("error", "Scan failed");
    log(response?.error || "Failed to scan page", "error");
  }
}

// Start processing all files (delegates to background)
async function startProcessAll() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.url.includes("podcast.adobe.com")) {
    setStatus("error", "Wrong page");
    return;
  }

  setProcessingUI(true);
  setStatus("working", "Starting...");
  log("Starting batch processing...", "info");

  chrome.runtime.sendMessage({
    type: "startProcessing",
    tabId: tab.id,
    slider1: parseInt(slider1.value),
    slider2: parseInt(slider2.value),
    slider3: parseInt(slider3.value),
  });
}

// Stop processing
function stopProcessing() {
  chrome.runtime.sendMessage({ type: "stop" });
  log("Stopping...", "warning");
  setStatus("waiting", "Stopping...");
}

// Process next audio file (manual mode)
async function processNext() {
  setStatus("working", "Processing...");
  log("Selecting next audio file...");

  const response = await sendMessage("selectNext");

  if (response && response.success) {
    log("Audio selected, setting slider values...", "info");

    const sliderResponse = await sendMessage("setSliders", {
      value1: parseInt(slider1.value),
      value2: parseInt(slider2.value),
      value3: parseInt(slider3.value),
    });

    if (sliderResponse && sliderResponse.success) {
      setStatus("waiting", "Ready to download");
      log("Sliders set. Click Download when ready.", "success");
      btnDownload.disabled = false;
      btnProcess.disabled = true;
    } else {
      setStatus("error", "Slider error");
      log(sliderResponse?.error || "Failed to set sliders", "error");
    }
  } else {
    if (response?.noMore) {
      setStatus("success", "All done!");
      log("No more audio files to process", "success");
    } else {
      setStatus("error", "Selection failed");
      log(response?.error || "Failed to select audio", "error");
    }
  }
}

// Trigger download (manual mode)
async function triggerDownload() {
  setStatus("working", "Downloading...");
  log("Triggering download...");

  const response = await sendMessage("download");

  if (response && response.success) {
    setStatus("waiting", "Download started");
    log("Download started. Click Delete to remove and continue.", "success");
    btnDownload.disabled = true;
    btnDelete.disabled = false;
  } else {
    setStatus("error", "Download failed");
    log(response?.error || "Failed to trigger download", "error");
  }
}

// Trigger delete (manual mode)
async function triggerDelete() {
  setStatus("working", "Deleting...");
  log("Deleting current audio...");

  const response = await sendMessage("delete");

  if (response && response.success) {
    log("Deleted successfully", "success");
    btnDelete.disabled = true;
    await scanPage();
    btnProcess.disabled = false;
  } else {
    setStatus("error", "Delete failed");
    log(response?.error || "Failed to delete audio", "error");
  }
}
