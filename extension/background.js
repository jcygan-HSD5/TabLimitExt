"use strict";

const DEFAULT_MAX_TABS = 10;
let maxTabs = DEFAULT_MAX_TABS;
let policySource = "default";
let work = Promise.resolve();

// Serialize checks so simultaneous tab openings do not race each other.
// A failed Chrome API call must not break subsequent event processing.
function enqueue(task) {
  work = work.then(task).catch((error) => {
    console.error("In-House Tab Limit:", error);
  });
  return work;
}

async function readPolicy() {
  try {
    const policy = await chrome.storage.managed.get("MaxTabs");
    const valid = Number.isInteger(policy.MaxTabs) &&
      policy.MaxTabs >= 1 && policy.MaxTabs <= 2147483647;
    maxTabs = valid ? policy.MaxTabs : DEFAULT_MAX_TABS;
    policySource = valid ? "administrator policy" : "default";
  } catch (error) {
    // Keep the last value read by this worker, or 10 on a fresh worker.
    console.error("Could not read managed policy; keeping limit", maxTabs, error);
  }
}

async function showPolicy() {
  await chrome.action.setBadgeBackgroundColor({ color: "#2457C5" });
  await chrome.action.setBadgeText({ text: String(maxTabs) });
  await chrome.action.setTitle({
    title: `Tab limit: ${maxTabs} (${policySource}). Close a tab before opening another at the limit.`
  });
}

async function refreshPolicy() {
  await readPolicy();
  await showPolicy();
}

async function checkNewTab(tabId) {
  if (!Number.isInteger(tabId) || tabId < 0) return;

  // Re-read on each opening, including after the MV3 worker wakes up.
  await readPolicy();
  const tabs = await chrome.tabs.query({});
  if (tabs.length <= maxTabs || !tabs.some((tab) => tab.id === tabId)) return;

  // Close only the newly created tab. Never trim unrelated existing tabs.
  // Chrome may reject removal if a tab has already closed or is being dragged;
  // enqueue logs the error and allows later openings to be checked.
  await chrome.tabs.remove(tabId);
}

// Register listeners synchronously so Chrome can wake the service worker.
chrome.tabs.onCreated.addListener((tab) => enqueue(() => checkNewTab(tab.id)));
chrome.storage.onChanged.addListener((_changes, areaName) => {
  if (areaName === "managed") return enqueue(refreshPolicy);
});
chrome.runtime.onInstalled.addListener(() => enqueue(refreshPolicy));
chrome.runtime.onStartup.addListener(() => enqueue(refreshPolicy));

// Initialization deliberately does not close any already-open tabs.
enqueue(refreshPolicy);
