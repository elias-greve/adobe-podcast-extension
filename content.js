// Adobe Podcast Enhance - Content Script
// This script runs on podcast.adobe.com pages and handles DOM manipulation

console.log("[Adobe Podcast Automation] Content script loaded");

// ============================================================================
// SELECTORS - Update these based on actual page inspection
// ============================================================================
//
// HOW TO FIND SELECTORS:
// 1. Open https://podcast.adobe.com/de/enhance in Arc
// 2. Upload some audio files
// 3. Right-click on elements and select "Inspect"
// 4. Find unique selectors (data-testid, class names, aria-labels)
// 5. Update the selectors below
//
// Common selector strategies:
// - [data-testid="audio-item"]
// - [aria-label="Download"]
// - .audio-list-item
// - button[type="submit"]
// ============================================================================

const SELECTORS = {
  // Audio items in the track list - children of track-list-container
  audioItem: '[data-testid="track-list-container"] > div',

  // Container holding all audio items
  audioList: '[data-testid="track-list-container"]',

  // RC-Slider handles (the draggable parts)
  // speech-strength-container has first slider, background-strength-container has second
  sliderContainer1: '[data-testid="speech-strength-container"] .rc-slider',
  sliderContainer2: '[data-testid="background-strength-container"] .rc-slider',
  sliderContainer3: '[data-testid="music-strength-container"] .rc-slider',

  // All slider handles
  allSliderHandles: ".rc-slider-handle",
  allSliders: ".rc-slider",

  // Download button - "Herunterladen" in German
  downloadButton: "button.sc-dCuZjY.iZJNIj",

  // Delete button - look for trash/delete icon or text
  deleteButton:
    '[aria-label*="Delete"], [aria-label*="Löschen"], [aria-label*="Remove"], [aria-label*="Entfernen"]',

  // Selected/active state indicator
  selectedItem:
    '.selected, [aria-selected="true"], .active, [data-selected="true"]',
};

// State
let currentItemIndex = 0;
let audioItems = [];

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

// Find element using multiple selector fallbacks
function findElement(selectorString) {
  const selectors = selectorString.split(",").map((s) => s.trim());
  for (const selector of selectors) {
    try {
      const element = document.querySelector(selector);
      if (element) {
        console.log(`[Automation] Found element with selector: ${selector}`);
        return element;
      }
    } catch (e) {
      // Invalid selector, skip
    }
  }
  return null;
}

// Find all elements using multiple selector fallbacks
function findAllElements(selectorString) {
  const selectors = selectorString.split(",").map((s) => s.trim());
  for (const selector of selectors) {
    try {
      const elements = document.querySelectorAll(selector);
      if (elements.length > 0) {
        console.log(
          `[Automation] Found ${elements.length} elements with selector: ${selector}`,
        );
        return Array.from(elements);
      }
    } catch (e) {
      // Invalid selector, skip
    }
  }
  return [];
}

// Simulate user interaction (works better with React)
function simulateClick(element) {
  if (!element) return false;

  // Try multiple event types for React compatibility
  const events = ["mousedown", "mouseup", "click"];
  events.forEach((eventType) => {
    element.dispatchEvent(
      new MouseEvent(eventType, {
        bubbles: true,
        cancelable: true,
        view: window,
      }),
    );
  });

  return true;
}

// Set slider value with proper events for React
function setSliderValue(slider, value) {
  if (!slider) return false;

  // Set the value
  const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value",
  ).set;

  nativeInputValueSetter.call(slider, value);

  // Dispatch events for React to pick up the change
  slider.dispatchEvent(new Event("input", { bubbles: true }));
  slider.dispatchEvent(new Event("change", { bubbles: true }));

  // Also try React-specific approach
  const event = new Event("input", { bubbles: true });
  Object.defineProperty(event, "target", { value: { value: value } });
  slider.dispatchEvent(event);

  console.log(`[Automation] Set slider to ${value}`);
  return true;
}

// Wait for element to appear
function waitForElement(selectorString, timeout = 5000) {
  return new Promise((resolve) => {
    const element = findElement(selectorString);
    if (element) {
      resolve(element);
      return;
    }

    const observer = new MutationObserver(() => {
      const element = findElement(selectorString);
      if (element) {
        observer.disconnect();
        resolve(element);
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    setTimeout(() => {
      observer.disconnect();
      resolve(null);
    }, timeout);
  });
}

// ============================================================================
// ACTIONS
// ============================================================================

// Scan page for audio items
function scanPage() {
  audioItems = findAllElements(SELECTORS.audioItem);
  currentItemIndex = 0;

  // If no items found with specific selectors, try to find any interactive elements
  if (audioItems.length === 0) {
    // Look for elements that might be audio items based on common patterns
    const possibleItems = document.querySelectorAll(
      '[role="button"], [tabindex="0"]',
    );
    console.log(
      `[Automation] Found ${possibleItems.length} possible interactive elements`,
    );
  }

  return {
    success: true,
    count: audioItems.length,
  };
}

// Select next audio item
function selectNext() {
  audioItems = findAllElements(SELECTORS.audioItem);

  if (audioItems.length === 0) {
    return {
      success: false,
      error: "No audio items found. Check selectors.",
      noMore: true,
    };
  }

  if (currentItemIndex >= audioItems.length) {
    return { success: false, noMore: true };
  }

  const item = audioItems[currentItemIndex];
  if (!item) {
    return {
      success: false,
      error: "Item not found at index " + currentItemIndex,
    };
  }

  simulateClick(item);
  console.log(
    `[Automation] Selected item ${currentItemIndex + 1} of ${audioItems.length}`,
  );

  return { success: true, index: currentItemIndex, total: audioItems.length };
}

// Set RC-Slider value by simulating a click on the rail at the target position
function setRcSliderValue(sliderContainer, percentage) {
  if (!sliderContainer) return false;

  const rail = sliderContainer.querySelector(".rc-slider-rail");
  if (!rail) {
    console.log("[Automation] No slider rail found");
    return false;
  }

  const railRect = rail.getBoundingClientRect();

  // RC-Slider calculates percentage directly from click position on the rail
  // clickX relative to rail left / rail width = percentage
  // So: targetX = railRect.left + (railRect.width * percentage / 100)
  const targetX = railRect.left + (railRect.width * percentage) / 100;
  const targetY = railRect.top + railRect.height / 2;

  // Simulate a click directly on the rail at the target position
  // RC-Slider listens for mousedown on the slider container and calculates value from position
  const mousedown = new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true,
    clientX: targetX,
    clientY: targetY,
    view: window,
  });

  const mouseup = new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true,
    clientX: targetX,
    clientY: targetY,
    view: window,
  });

  // Dispatch to the slider container (RC-Slider listens at container level)
  sliderContainer.dispatchEvent(mousedown);
  sliderContainer.dispatchEvent(mouseup);

  console.log(
    `[Automation] Set slider to ${percentage}% (targetX: ${targetX}, railLeft: ${railRect.left}, railWidth: ${railRect.width})`,
  );
  return true;
}

// Set slider values
function setSliders(value1, value2, value3) {
  // Find the slider containers
  const slider1 = findElement(SELECTORS.sliderContainer1);
  const slider2 = findElement(SELECTORS.sliderContainer2);
  const slider3 = findElement(SELECTORS.sliderContainer3);

  // Fallback: find all rc-sliders
  let sliders = [];
  if (slider1) sliders.push(slider1);
  if (slider2) sliders.push(slider2);

  if (sliders.length === 0) {
    sliders = findAllElements(SELECTORS.allSliders);
  }

  if (sliders.length === 0) {
    return {
      success: false,
      error: "No sliders found. Check if an audio file is selected.",
    };
  }

  console.log(
    `[Automation] Found ${sliders.length} slider(s), music slider: ${slider3 ? "yes" : "no"}`,
  );

  // Set first slider (speech enhancement)
  if (sliders[0]) {
    setRcSliderValue(sliders[0], value1);
  }

  // Set second slider (background noise) if exists
  if (sliders[1]) {
    setRcSliderValue(sliders[1], value2);
  } else if (sliders.length === 1) {
    console.log("[Automation] Only one slider found, using value1 only");
  }

  // Set third slider (music) if exists
  if (slider3 && value3 !== undefined) {
    setRcSliderValue(slider3, value3);
  }

  return {
    success: true,
    slidersFound: sliders.length,
    musicSlider: !!slider3,
  };
}

// Get current slider values from the page
function getSliders() {
  const slider1 = findElement(SELECTORS.sliderContainer1);
  const slider2 = findElement(SELECTORS.sliderContainer2);
  const slider3 = findElement(SELECTORS.sliderContainer3);

  const values = {};

  if (slider1) {
    const handle = slider1.querySelector(".rc-slider-handle");
    if (handle)
      values.value1 = 100 - parseInt(handle.getAttribute("aria-valuenow"));
  }
  if (slider2) {
    const handle = slider2.querySelector(".rc-slider-handle");
    if (handle)
      values.value2 = 100 - parseInt(handle.getAttribute("aria-valuenow"));
  }
  if (slider3) {
    const handle = slider3.querySelector(".rc-slider-handle");
    if (handle)
      values.value3 = 100 - parseInt(handle.getAttribute("aria-valuenow"));
  }

  if (Object.keys(values).length === 0) {
    return {
      success: false,
      error: "No sliders found. Check if an audio file is selected.",
    };
  }

  console.log("[Automation] Read slider values:", values);
  return { success: true, ...values };
}

// Trigger download
function triggerDownload() {
  const downloadBtn = findElement(SELECTORS.downloadButton);

  if (!downloadBtn) {
    // Try finding button by text content
    const buttons = Array.from(document.querySelectorAll("button"));
    const downloadByText = buttons.find(
      (btn) =>
        btn.textContent.toLowerCase().includes("download") ||
        btn.textContent.toLowerCase().includes("herunterladen"),
    );

    if (downloadByText) {
      simulateClick(downloadByText);
      return { success: true };
    }

    return {
      success: false,
      error: "Download button not found. Check selectors.",
    };
  }

  simulateClick(downloadBtn);
  return { success: true };
}

// Trigger delete
function triggerDelete() {
  const deleteBtn = findElement(SELECTORS.deleteButton);

  if (!deleteBtn) {
    // Try finding button by text content
    const buttons = Array.from(document.querySelectorAll("button"));
    const deleteByText = buttons.find(
      (btn) =>
        btn.textContent.toLowerCase().includes("delete") ||
        btn.textContent.toLowerCase().includes("remove") ||
        btn.textContent.toLowerCase().includes("löschen") ||
        btn.textContent.toLowerCase().includes("entfernen"),
    );

    if (deleteByText) {
      simulateClick(deleteByText);
      currentItemIndex = 0; // Reset since list changed
      return { success: true };
    }

    return {
      success: false,
      error: "Delete button not found. Check selectors.",
    };
  }

  simulateClick(deleteBtn);
  currentItemIndex = 0; // Reset since list changed
  return { success: true };
}

// ============================================================================
// MESSAGE HANDLER
// ============================================================================

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log("[Automation] Received message:", request.action);

  switch (request.action) {
    case "scan":
      sendResponse(scanPage());
      break;

    case "selectNext":
      sendResponse(selectNext());
      break;

    case "setSliders":
      sendResponse(setSliders(request.value1, request.value2, request.value3));
      break;

    case "getSliders":
      sendResponse(getSliders());
      break;

    case "download":
      sendResponse(triggerDownload());
      break;

    case "delete":
      sendResponse(triggerDelete());
      break;

    case "debug":
      // Return debug info about what's on the page
      const info = {
        audioItems: findAllElements(SELECTORS.audioItem).length,
        sliders: findAllElements(SELECTORS.allSliders).length,
        downloadBtn: !!findElement(SELECTORS.downloadButton),
        deleteBtn: !!findElement(SELECTORS.deleteButton),
        allButtons: document.querySelectorAll("button").length,
        allInputs: document.querySelectorAll("input").length,
      };
      console.log("[Automation] Debug info:", info);
      sendResponse({ success: true, info });
      break;

    default:
      sendResponse({ success: false, error: "Unknown action" });
  }

  return true; // Keep channel open for async response
});

// Log when script is ready
console.log("[Adobe Podcast Automation] Ready. Open extension popup to start.");
