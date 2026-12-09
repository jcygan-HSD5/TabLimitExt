"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");
const source = fs.readFileSync(path.resolve(__dirname, "../extension/popup.js"), "utf8");

async function popup(response, reject = false) {
  const elements = Object.fromEntries(["status", "version", "open-tabs", "district-limit", "policy-source", "device-scope", "scope-note"].map((id) => [id, { textContent: "—" }]));
  const context = vm.createContext({
    document: { getElementById: (id) => elements[id] },
    chrome: { runtime: {
      getManifest: () => ({ version: "1.2.0" }),
      async sendMessage(message) {
        assert.equal(message.type, "getDiagnostics");
        if (reject) throw new Error("Background unavailable");
        return response;
      }
    } }
  });
  // Avoid the auto-start so the test can await the exact display update.
  vm.runInContext(source.replace(/loadDiagnostics\(\);\s*$/, ""), context);
  await vm.runInContext("loadDiagnostics()", context);
  return elements;
}

test("popup labels the district cap separately from current tabs", async () => {
  const ui = await popup({ openTabs: 4, maxTabs: 7, policySource: "managed", policyReadFailed: false });
  assert.equal(ui["open-tabs"].textContent, "4");
  assert.equal(ui["district-limit"].textContent, "7");
  assert.equal(ui["policy-source"].textContent, "Administrator policy");
  assert.equal(ui["device-scope"].textContent, "Managed ChromeOS");
  assert.equal(ui.version.textContent, "1.2.0");
});

test("popup reports inactive devices without displaying a monitored count or applied cap", async () => {
  for (const inactiveReason of ["other-platform", "unverified-device", "verification-unavailable"]) {
    const ui = await popup({ active: false, inactiveReason });
    assert.equal(ui["device-scope"].textContent, "Inactive");
    assert.equal(ui["open-tabs"].textContent, "Not monitored");
    assert.equal(ui["district-limit"].textContent, "Not applied");
    assert.equal(ui["policy-source"].textContent, "Inactive");
    assert.match(ui.status.textContent, /inactive/i);
    assert.doesNotMatch(ui["scope-note"].textContent, /Counts all/);
  }
});

test("popup explains cached policy and default fallback accurately", async () => {
  const cached = await popup({ openTabs: 7, maxTabs: 7, policySource: "cached", policyReadFailed: true });
  assert.match(cached.status.textContent, /last saved district limit/);
  const fallback = await popup({ openTabs: 1, maxTabs: 10, policySource: "default", policyReadFailed: true });
  assert.match(fallback.status.textContent, /default limit/);
  assert.doesNotMatch(fallback.status.textContent, /saved/);
});

test("popup shows diagnostic failures without inventing a count or limit", async () => {
  for (const [response, reject] of [[{ error: "Diagnostics unavailable" }, false], [undefined, true]]) {
    const ui = await popup(response, reject);
    assert.equal(ui["open-tabs"].textContent, "—");
    assert.equal(ui["district-limit"].textContent, "—");
    assert.equal(ui["policy-source"].textContent, "Unavailable");
    assert.match(ui.status.textContent, /unavailable/i);
  }
});
