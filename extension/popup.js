"use strict";

async function loadDiagnostics() {
  const status = document.getElementById("status");
  document.getElementById("version").textContent = chrome.runtime.getManifest().version;
  try {
    const result = await chrome.runtime.sendMessage({ type: "getDiagnostics" });
    if (!result || result.error) throw new Error(result?.error || "Diagnostics are temporarily unavailable. Close and reopen this panel to try again.");
    if (result.active === false) {
      document.getElementById("device-scope").textContent = "Inactive";
      document.getElementById("open-tabs").textContent = "Not monitored";
      document.getElementById("district-limit").textContent = "Not applied";
      document.getElementById("policy-source").textContent = "Inactive";
      document.getElementById("scope-note").textContent = "HSD Tab Limit applies only to district-managed ChromeOS devices.";
      status.textContent = result.inactiveReason === "other-platform"
        ? "Tab limiting and notifications are inactive on this operating system."
        : "Managed ChromeOS enrollment could not be verified. Tab limiting and notifications are inactive.";
      return;
    }
    document.getElementById("device-scope").textContent = "Managed ChromeOS";
    document.getElementById("open-tabs").textContent = String(result.openTabs);
    document.getElementById("district-limit").textContent = String(result.maxTabs);
    document.getElementById("policy-source").textContent = {
      managed: "Administrator policy",
      cached: "Saved district policy",
      default: "Default"
    }[result.policySource] || "Unknown";
    if (result.policyReadFailed) {
      status.textContent = result.policySource === "cached"
        ? "Policy unavailable. Using the last saved district limit."
        : "Policy unavailable. Using the default limit.";
    } else if (result.policySource === "default") {
      status.textContent = "No valid district policy received. Using the default limit.";
    } else {
      status.textContent = "The district tab limit helps your Chromebook run smoothly.";
    }
  } catch (error) {
    document.getElementById("device-scope").textContent = "Unavailable";
    document.getElementById("policy-source").textContent = "Unavailable";
    status.textContent = error.message;
  }
}

loadDiagnostics();
