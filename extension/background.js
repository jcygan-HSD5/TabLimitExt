"use strict";

const DEFAULT_MAX_TABS = 10;
const CACHE_KEY = "lastKnownMaxTabs";
const NOTICE_KEY = "limitNoticeShown";
let maxTabs = DEFAULT_MAX_TABS;
let policySource = "default";
let policyReadFailed = false;
let savedStateLoaded = false;
let savedMaxTabs;
let noticeShown = false;
let work = Promise.resolve();
let deviceCheck;

function validLimit(value) {
  return Number.isInteger(value) && value >= 1 && value <= 2147483647;
}

// Serialize openings, policy changes, and diagnostic requests.
function enqueue(task) {
  work = work.then(task).catch((error) => {
    console.error("HSD Tab Limit:", error);
  });
  return work;
}

async function detectManagedChromeOS() {
  try {
    const platform = await chrome.runtime.getPlatformInfo();
    if (platform.os !== "cros") return { active: false, reason: "other-platform" };
    const attributes = chrome.enterprise?.deviceAttributes;
    if (typeof attributes?.getDirectoryDeviceId !== "function") {
      return { active: false, reason: "unverified-device" };
    }
    // Available only to policy-installed ChromeOS extensions. A nonempty ID
    // confirms enrollment and an affiliated user. Never persist or expose it.
    const deviceId = await attributes.getDirectoryDeviceId();
    return typeof deviceId === "string" && deviceId.trim().length > 0
      ? { active: true, reason: "managed-chromeos" }
      : { active: false, reason: "unverified-device" };
  } catch (error) {
    console.error("HSD Tab Limit: device eligibility could not be verified", error);
    return { active: false, reason: "verification-unavailable" };
  }
}

async function deviceEligibility() {
  // Cache only in this worker, never across devices or sessions. Retry API
  // failures on the next event so a temporary outage can recover.
  if (!deviceCheck) deviceCheck = detectManagedChromeOS();
  const result = await deviceCheck;
  if (result.reason === "verification-unavailable") deviceCheck = undefined;
  return result;
}

async function showInactive() {
  await chrome.action.setBadgeText({ text: "" });
  await chrome.action.setTitle({ title: "HSD Tab Limit: inactive on this device. Click for diagnostics." });
}

async function restoreSavedState() {
  if (savedStateLoaded) return;
  try {
    const saved = await chrome.storage.local.get([CACHE_KEY, NOTICE_KEY]);
    savedMaxTabs = validLimit(saved[CACHE_KEY]) ? saved[CACHE_KEY] : undefined;
    if (savedMaxTabs !== undefined) {
      maxTabs = savedMaxTabs;
      policySource = "cached";
    }
    noticeShown = saved[NOTICE_KEY] === true;
    savedStateLoaded = true;
  } catch (error) {
    console.error("HSD Tab Limit: could not restore local state", error);
  }
}

async function readPolicy() {
  await restoreSavedState();
  let policy;
  try {
    policy = await chrome.storage.managed.get("MaxTabs");
    policyReadFailed = false;
  } catch (error) {
    policyReadFailed = true;
    if (policySource === "managed") policySource = "cached";
    console.error("HSD Tab Limit: policy unavailable; keeping limit", maxTabs, error);
    return;
  }

  const managed = validLimit(policy.MaxTabs);
  maxTabs = managed ? policy.MaxTabs : DEFAULT_MAX_TABS;
  policySource = managed ? "managed" : "default";
  try {
    if (managed && savedMaxTabs !== maxTabs) {
      await chrome.storage.local.set({ [CACHE_KEY]: maxTabs });
      savedMaxTabs = maxTabs;
    } else if (!managed) {
      // A successful read with missing/invalid policy deliberately clears the
      // cached district limit. An administrator removing policy is not an outage.
      await chrome.storage.local.remove(CACHE_KEY);
      savedMaxTabs = undefined;
    }
  } catch (error) {
    // A persistence failure must not replace a valid current managed policy.
    console.error("HSD Tab Limit: could not save policy state", error);
  }
}

async function showPolicy() {
  await chrome.action.setBadgeBackgroundColor({ color: "#B91C2C" });
  await chrome.action.setBadgeText({ text: String(maxTabs) });
  const source = { managed: "administrator policy", cached: "saved administrator policy", default: "default" }[policySource];
  await chrome.action.setTitle({ title: `HSD Tab Limit: ${maxTabs} (${source}). Click for diagnostics.` });
}

async function refreshPolicy() {
  const device = await deviceEligibility();
  if (!device.active) {
    await showInactive();
    return device;
  }
  await readPolicy();
  await showPolicy();
  return device;
}

async function startUserSession() {
  if (!(await deviceEligibility()).active) return refreshPolicy();
  // onStartup runs when the Chrome profile starts a new browser/sign-in
  // session, not when this service worker merely wakes up.
  try {
    await chrome.storage.local.remove(NOTICE_KEY);
    noticeShown = false;
  } catch (error) {
    noticeShown = true;
    console.error("HSD Tab Limit: could not reset session notice", error);
  }
  await refreshPolicy();
}

async function explainLimitOnce() {
  // Acknowledgement lasts for this user/browser session. Only onStartup resets
  // it; worker wakes, extension updates, and policy changes do not.
  if (noticeShown || !savedStateLoaded) return;
  noticeShown = true;
  try {
    await chrome.storage.local.set({ [NOTICE_KEY]: true });
  } catch (error) {
    // Without a durable marker, skip the notification rather than risk spam
    // every time the worker restarts while local storage is unavailable.
    console.error("HSD Tab Limit: could not save notice acknowledgement", error);
    return;
  }
  try {
    const options = {
      type: "basic",
      iconUrl: "icons/icon128.png",
      title: "HSD Tab Limit",
      message: "The district limits open tabs to help your Chromebook run smoothly. Close a tab before opening another.",
      silent: true,
      requireInteraction: false
    };
    // Callback form also supports Chrome 102–115 (Promise support came later).
    await new Promise((resolve, reject) => {
      chrome.notifications.create("hsd-tab-limit-notice", options, () => {
        const error = chrome.runtime.lastError;
        if (error) reject(new Error(error.message));
        else resolve();
      });
    });
  } catch (error) {
    console.error("HSD Tab Limit: notification unavailable", error);
  }
}

async function checkNewTab(tabId) {
  if (!Number.isInteger(tabId) || tabId < 0) return;
  if (!(await deviceEligibility()).active) return;
  await readPolicy();
  const tabs = await chrome.tabs.query({});
  if (tabs.length <= maxTabs || !tabs.some((tab) => tab.id === tabId)) return;

  // Only close the new tab; never trim unrelated existing work.
  await chrome.tabs.remove(tabId);
  await explainLimitOnce();
}

chrome.tabs.onCreated.addListener((tab) => enqueue(() => checkNewTab(tab.id)));
chrome.storage.onChanged.addListener((_changes, areaName) => {
  if (areaName === "managed") return enqueue(refreshPolicy);
});
chrome.runtime.onInstalled.addListener(() => enqueue(refreshPolicy));
chrome.runtime.onStartup.addListener(() => enqueue(startUserSession));
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id || message?.type !== "getDiagnostics") return false;
  enqueue(async () => {
    try {
      const device = await refreshPolicy();
      if (!device.active) {
        sendResponse({ active: false, inactiveReason: device.reason, version: chrome.runtime.getManifest().version });
        return;
      }
      const tabs = await chrome.tabs.query({});
      sendResponse({
        active: true,
        openTabs: tabs.length,
        maxTabs,
        policySource,
        policyReadFailed,
        version: chrome.runtime.getManifest().version
      });
    } catch (error) {
      console.error("HSD Tab Limit: diagnostics unavailable", error);
      sendResponse({ error: "Diagnostics are temporarily unavailable. Close and reopen this panel to try again." });
    }
  });
  return true;
});

// Listeners are registered synchronously, before restoring any persisted state.
// Initialization deliberately preserves all already-open tabs.
enqueue(refreshPolicy);
