"use strict";

async function loadDiagnostics() {
  const status = document.getElementById("status");
  document.getElementById("version").textContent = chrome.runtime.getManifest().version;
  try {
    const result = await chrome.runtime.sendMessage({ type: "getDiagnostics" });
    if (!result || result.error) throw new Error(result?.error || "Diagnostics are temporarily unavailable. Close and reopen this panel to try again.");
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
    document.getElementById("policy-source").textContent = "Unavailable";
    status.textContent = error.message;
  }
}

loadDiagnostics();
