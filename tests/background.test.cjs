"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const crypto = require("node:crypto");
const { test } = require("node:test");

const root = path.resolve(__dirname, "..");
const source = fs.readFileSync(path.join(root, "extension/background.js"), "utf8");

test("direct deployment ID, version, public key, and update manifest agree", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "extension/manifest.json")));
  const config = JSON.parse(fs.readFileSync(path.join(root, "deployment/admin-console-values.json")));
  const xml = fs.readFileSync(path.join(root, "deployment/updates.xml"), "utf8");
  const publicKey = Buffer.from(manifest.key, "base64");
  assert.equal(crypto.createPublicKey({ key: publicKey, type: "spki", format: "der" }).asymmetricKeyType, "rsa");
  const id = crypto.createHash("sha256").update(publicKey).digest().subarray(0, 16)
    .toString("hex").replace(/[0-9a-f]/g, (digit) => String.fromCharCode(97 + parseInt(digit, 16)));
  assert.equal(config.extensionId, id);
  assert.equal(config.updateUrl, manifest.update_url);
  assert.equal(config.version, manifest.version);
  assert.ok(xml.includes(`appid="${id}"`));
  assert.ok(xml.includes(`version="${manifest.version}"`));
  assert.ok(xml.includes(`codebase="${config.downloadUrl}"`));
  assert.ok(config.downloadUrl.endsWith(`/v${manifest.version}/hsd-tab-limit-${manifest.version}.crx`));
});

function event() {
  const listeners = [];
  return {
    addListener(listener) { listeners.push(listener); },
    emit(...args) { return Promise.all(listeners.map((listener) => listener(...args))); }
  };
}

function browser({ policy = {}, count = 0, local = {}, platform = "cros", deviceId = "test-enrolled-device" } = {}) {
  const state = {
    policy,
    platform,
    deviceId,
    deviceChecks: 0,
    policyReads: 0,
    tabQueries: 0,
    localReads: 0,
    local: { ...local },
    notifications: [],
    notificationAttempts: 0,
    tabs: Array.from({ length: count }, (_, index) => ({ id: index + 1, windowId: 1 })),
    removed: [],
    errors: [],
    readError: false,
    queryError: false,
    removeError: false,
    nextId: count + 1
  };
  const chrome = {
    storage: {
      managed: {
        async get(key) {
          state.policyReads++;
          assert.equal(key, "MaxTabs");
          if (state.readError) throw new Error("Managed storage unavailable");
          return { ...state.policy };
        }
      },
      local: {
        async get() {
          state.localReads++;
          if (state.localReadError) throw new Error("Local storage unavailable");
          return { ...state.local };
        },
        async set(values) {
          if (state.localWriteError) throw new Error("Local storage write failed");
          Object.assign(state.local, values);
        },
        async remove(key) {
          if (state.localWriteError) throw new Error("Local storage write failed");
          delete state.local[key];
        }
      },
      onChanged: event()
    },
    tabs: {
      onCreated: event(),
      async query(query) {
        state.tabQueries++;
        assert.equal(Object.keys(query).length, 0, "Count across every accessible window");
        if (state.queryError) throw new Error("Query failed");
        return state.tabs.map((tab) => ({ ...tab }));
      },
      async remove(id) {
        if (state.removeError) throw new Error("Tab is being dragged");
        assert.ok(state.tabs.some((tab) => tab.id === id));
        state.removed.push(id);
        state.tabs = state.tabs.filter((tab) => tab.id !== id);
      }
    },
    action: {
      async setBadgeText({ text }) { state.badge = text; },
      async setBadgeBackgroundColor() {},
      async setTitle({ title }) { state.title = title; }
    },
    notifications: {
      create(id, options, callback) {
        state.notificationAttempts++;
        if (state.notificationError) {
          chrome.runtime.lastError = { message: "Notifications unavailable" };
          callback();
          delete chrome.runtime.lastError;
          return;
        }
        state.notifications.push({ id, ...options });
        callback(id);
      }
    },
    enterprise: {
      deviceAttributes: {
        async getDirectoryDeviceId() {
          state.deviceChecks++;
          if (state.enrollmentError) throw new Error("Enrollment check unavailable");
          return state.deviceId;
        }
      }
    },
    runtime: {
      id: "mcolokmcdjehkkkjnhoanhndgkcackaf",
      getManifest: () => JSON.parse(fs.readFileSync(path.join(root, "extension/manifest.json"))),
      async getPlatformInfo() {
        if (state.platformError) throw new Error("Platform unavailable");
        return { os: state.platform };
      },
      onInstalled: event(), onStartup: event(), onMessage: event()
    }
  };
  let context;
  function startWorker() {
    // A fresh worker has fresh listeners and no in-memory limit cache.
    chrome.tabs.onCreated = event();
    chrome.storage.onChanged = event();
    chrome.runtime.onInstalled = event();
    chrome.runtime.onStartup = event();
    chrome.runtime.onMessage = event();
    context = vm.createContext({
      chrome,
      console: { error: (...args) => state.errors.push(args) }
    });
    vm.runInContext(source, context);
  }
  startWorker();
  return {
    state,
    chrome,
    startWorker,
    diagnostics() {
      return new Promise((resolve) => {
        chrome.runtime.onMessage.emit({ type: "getDiagnostics" }, { id: chrome.runtime.id }, resolve);
      });
    },
    async idle() { await vm.runInContext("work", context); },
    async open(properties = {}) {
      const tab = { id: state.nextId++, windowId: 1, ...properties };
      state.tabs.push(tab);
      await chrome.tabs.onCreated.emit(tab);
      return tab.id;
    },
    async setPolicy(value) {
      state.policy = value;
      await chrome.storage.onChanged.emit({}, "managed");
    }
  };
}

test("allows tabs through the default limit and closes only excess new tabs", async () => {
  const b = browser({ count: 9 });
  await b.idle();
  assert.equal(b.state.badge, "10");
  await b.open();
  assert.equal(b.state.tabs.length, 10);
  const excess = await b.open();
  assert.equal(b.state.tabs.length, 10);
  assert.deepEqual(b.state.removed, [excess]);
  // Closing an existing tab frees one slot.
  b.state.tabs.shift();
  await b.open();
  assert.equal(b.state.tabs.length, 10);
  assert.deepEqual(b.state.removed, [excess]);
});

test("shares a managed limit across windows, pinned, grouped, and discarded tabs", async () => {
  const b = browser({ policy: { MaxTabs: 3 } });
  await b.idle();
  await b.open({ windowId: 1, pinned: true });
  await b.open({ windowId: 2, groupId: 99 });
  await b.open({ windowId: 2, discarded: true });
  const excess = await b.open({ windowId: 3 });
  assert.equal(b.state.tabs.length, 3);
  assert.deepEqual(b.state.removed, [excess]);
  assert.match(b.state.title, /administrator policy/);
});

test("serializes a burst of 100 openings without over-closing existing tabs", async () => {
  const b = browser({ policy: { MaxTabs: 5 }, count: 3 });
  await b.idle();
  await Promise.all(Array.from({ length: 100 }, () => b.open()));
  assert.equal(b.state.tabs.length, 5);
  assert.equal(b.state.removed.length, 98);
  assert.ok([1, 2, 3].every((id) => b.state.tabs.some((tab) => tab.id === id)));
});

test("Windows, macOS, Linux, and other operating systems never enforce or notify", async () => {
  for (const platform of ["win", "mac", "linux", "android", "openbsd", "fuchsia"]) {
    const b = browser({ platform, policy: { MaxTabs: 1 }, count: 12, local: { lastKnownMaxTabs: 1 } });
    await b.idle();
    await b.chrome.runtime.onInstalled.emit({ reason: "update" });
    await b.chrome.runtime.onStartup.emit();
    await Promise.all(Array.from({ length: 20 }, () => b.open()));
    await b.setPolicy({ MaxTabs: 2 });
    const diagnostics = await b.diagnostics();
    assert.equal(diagnostics.active, false);
    assert.equal(diagnostics.inactiveReason, "other-platform");
    assert.equal(diagnostics.openTabs, undefined);
    assert.equal(diagnostics.maxTabs, undefined);
    assert.equal(b.state.tabs.length, 32);
    assert.deepEqual(b.state.removed, []);
    assert.equal(b.state.notificationAttempts, 0);
    assert.equal(b.state.deviceChecks, 0);
    assert.equal(b.state.policyReads, 0);
    assert.equal(b.state.tabQueries, 0);
    assert.equal(b.state.localReads, 0);
    assert.equal(b.state.local.lastKnownMaxTabs, 1);
    assert.equal(b.state.badge, "");
  }
});

test("a school managed policy on personal/unaffiliated ChromeOS does not activate enforcement", async () => {
  for (const deviceId of ["", "  ", undefined, null, 123]) {
    const b = browser({ deviceId: deviceId === undefined ? "" : deviceId, policy: { MaxTabs: 1 }, count: 12, local: { lastKnownMaxTabs: 1 } });
    await b.open();
    assert.equal(b.state.tabs.length, 13);
    assert.equal(b.state.notificationAttempts, 0);
    const info = await b.diagnostics();
    assert.equal(info.active, false);
    assert.equal(info.inactiveReason, "unverified-device");
    assert.equal(b.state.policyReads, 0);
    assert.equal(b.state.tabQueries, 0);
    assert.equal(b.state.localReads, 0);
  }
});

test("unavailable enterprise API leaves unmanaged/unpacked installations inactive", async () => {
  const b = browser({ count: 12 });
  delete b.chrome.enterprise;
  await b.open();
  assert.equal(b.state.tabs.length, 13);
  assert.equal((await b.diagnostics()).active, false);
  assert.equal(b.state.notificationAttempts, 0);
  assert.equal(b.state.tabQueries, 0);
});

test("platform and enrollment errors fail inactive and recover on the next event", async () => {
  for (const failure of ["platformError", "enrollmentError"]) {
    const b = browser({ policy: { MaxTabs: 1 }, count: 1 });
    b.state[failure] = true;
    await b.open();
    const info = await b.diagnostics();
    assert.equal(info.active, false);
    assert.equal(info.inactiveReason, "verification-unavailable");
    assert.equal(b.state.tabs.length, 2);
    assert.equal(b.state.notificationAttempts, 0);
    b.state[failure] = false;
    const excess = await b.open();
    assert.deepEqual(b.state.removed, [excess]);
    assert.equal((await b.diagnostics()).active, true);
  }
});

test("enrollment proof is checked once per worker and never stored or returned", async () => {
  const deviceId = "private-device-directory-record";
  const b = browser({ deviceId, policy: { MaxTabs: 1 }, count: 1 });
  await b.open();
  await b.open();
  const info = await b.diagnostics();
  assert.equal(info.active, true);
  assert.equal(b.state.deviceChecks, 1);
  assert.ok(!JSON.stringify(info).includes(deviceId));
  assert.ok(!JSON.stringify(b.state.local).includes(deviceId));
  assert.ok(!JSON.stringify(b.state.notifications).includes(deviceId));
  b.startWorker();
  await b.idle();
  assert.equal(b.state.deviceChecks, 2);
});

test("preserves existing tabs at installation, startup, and policy reduction", async () => {
  const b = browser({ count: 15 });
  await b.idle();
  await b.chrome.runtime.onInstalled.emit();
  await b.chrome.runtime.onStartup.emit();
  await b.setPolicy({ MaxTabs: 2 });
  assert.equal(b.state.tabs.length, 15);
  assert.deepEqual(b.state.removed, []);
  const excess = await b.open();
  assert.deepEqual(b.state.removed, [excess]);
  await b.setPolicy({ MaxTabs: 20 });
  await b.open();
  assert.equal(b.state.tabs.length, 16);
  assert.equal(b.state.badge, "20");
});

test("policy deletion returns to 10; other storage areas cannot change the limit", async () => {
  const b = browser({ count: 3, policy: { MaxTabs: 3 } });
  await b.idle();
  await b.chrome.storage.onChanged.emit({ MaxTabs: { newValue: 100 } }, "local");
  const excess = await b.open();
  assert.deepEqual(b.state.removed, [excess]);
  await b.setPolicy({});
  await b.open();
  assert.equal(b.state.tabs.length, 4);
  assert.equal(b.state.badge, "10");
});

test("rejects invalid limits and uses the default", async () => {
  for (const MaxTabs of [0, -1, 1.5, "20", true, null, 2147483648]) {
    const b = browser({ count: 10, policy: { MaxTabs } });
    await b.idle();
    await b.open();
    assert.equal(b.state.tabs.length, 10);
    assert.equal(b.state.badge, "10");
  }
});

test("supports a limit of one without closing the original tab", async () => {
  const b = browser({ count: 1, policy: { MaxTabs: 1 } });
  await b.open();
  assert.deepEqual(b.state.tabs.map((tab) => tab.id), [1]);
});

test("a fresh worker enforces managed policy on its very first event", async () => {
  const b = browser({ count: 3, policy: { MaxTabs: 3 } });
  await b.idle();
  b.startWorker();
  const excess = await b.open();
  assert.deepEqual(b.state.removed, [excess]);
  assert.equal(b.state.tabs.length, 3);
});

test("ignores already-closed tabs and invalid tab IDs", async () => {
  const b = browser({ count: 11 });
  await b.chrome.tabs.onCreated.emit({ id: 1000 });
  await b.chrome.tabs.onCreated.emit({ id: -1 });
  await b.chrome.tabs.onCreated.emit({});
  assert.deepEqual(b.state.removed, []);
  assert.deepEqual(b.state.errors, []);
});

test("keeps last known limit on a read failure and recovers when reads resume", async () => {
  const b = browser({ count: 3, policy: { MaxTabs: 3 } });
  await b.idle();
  b.state.readError = true;
  const excess = await b.open();
  assert.deepEqual(b.state.removed, [excess]);
  assert.ok(b.state.errors.length > 0);
  b.state.readError = false;
  await b.setPolicy({ MaxTabs: 4 });
  await b.open();
  assert.equal(b.state.tabs.length, 4);
});

test("uses default if managed storage fails on a fresh worker", async () => {
  const b = browser({ count: 10 });
  b.state.readError = true;
  await b.open();
  assert.equal(b.state.tabs.length, 10);
});

test("saved district limit survives worker/browser restart during a managed storage outage", async () => {
  const b = browser({ count: 7, policy: { MaxTabs: 7 } });
  await b.idle();
  assert.equal(b.state.local.lastKnownMaxTabs, 7);
  b.state.readError = true;
  b.startWorker();
  const excess = await b.open();
  assert.equal(b.state.tabs.length, 7);
  assert.deepEqual(b.state.removed, [excess]);
  const status = await b.diagnostics();
  assert.equal(status.maxTabs, 7);
  assert.equal(status.policySource, "cached");
  assert.equal(status.policyReadFailed, true);
  assert.equal(b.state.badge, "7");
  b.state.readError = false;
  await b.setPolicy({ MaxTabs: 9 });
  assert.equal(b.state.local.lastKnownMaxTabs, 9);
  assert.equal((await b.diagnostics()).policySource, "managed");
});

test("successful policy removal or invalid policy clears the saved district limit", async () => {
  for (const policy of [{}, { MaxTabs: 0 }, { MaxTabs: "7" }]) {
    const b = browser({ policy: { MaxTabs: 7 } });
    await b.idle();
    await b.setPolicy(policy);
    assert.equal(b.state.local.lastKnownMaxTabs, undefined);
    b.state.readError = true;
    b.startWorker();
    await b.idle();
    assert.equal(b.state.badge, "10");
  }
});

test("a corrupt saved limit cannot replace the default during an outage", async () => {
  for (const value of [0, -1, "7", true, 1.5, 2147483648]) {
    const b = browser({ local: { lastKnownMaxTabs: value }, count: 10 });
    b.state.readError = true;
    await b.open();
    assert.equal(b.state.tabs.length, 10);
    assert.equal(b.state.badge, "10");
  }
});

test("a failed cache write does not replace a valid current managed limit", async () => {
  const b = browser({ policy: { MaxTabs: 7 }, count: 7 });
  b.state.localWriteError = true;
  await b.open();
  assert.equal(b.state.tabs.length, 7);
  assert.equal((await b.diagnostics()).maxTabs, 7);
});

test("notice appears only after blocking, once across bursts, worker wakes, updates, and policy changes", async () => {
  const b = browser({ policy: { MaxTabs: 3 }, count: 2 });
  await b.idle();
  await b.open();
  assert.equal(b.state.notifications.length, 0);
  await Promise.all(Array.from({ length: 20 }, () => b.open()));
  assert.equal(b.state.notifications.length, 1);
  assert.equal(b.state.local.limitNoticeShown, true);
  const notice = b.state.notifications[0];
  assert.equal(notice.title, "HSD Tab Limit");
  assert.match(notice.message, /district.*Chromebook/i);
  assert.equal(notice.silent, true);
  assert.equal(notice.requireInteraction, false);
  b.startWorker();
  await b.chrome.runtime.onInstalled.emit({ reason: "update" });
  await b.open();
  await b.setPolicy({ MaxTabs: 1 });
  await b.open();
  assert.equal(b.state.notifications.length, 1);
  assert.equal(b.state.notificationAttempts, 1);
});

test("a new user/browser session permits one new notice and preserves the saved district limit", async () => {
  const b = browser({ policy: { MaxTabs: 7 }, count: 7 });
  await b.open();
  assert.equal(b.state.notifications.length, 1);
  assert.equal(b.state.local.lastKnownMaxTabs, 7);
  b.state.readError = true;
  b.startWorker();
  await b.chrome.runtime.onStartup.emit();
  assert.equal(b.state.local.lastKnownMaxTabs, 7);
  assert.equal(b.state.local.limitNoticeShown, undefined);
  await b.open();
  await b.open();
  assert.equal(b.state.notifications.length, 2);
  b.startWorker();
  await b.open();
  assert.equal(b.state.notifications.length, 2);
  assert.equal(b.state.tabs.length, 7);
  b.startWorker();
  await b.chrome.runtime.onStartup.emit();
  await b.open();
  assert.equal(b.state.notifications.length, 3);
});

test("upgrading from the profile-wide notice resets it at the next user session", async () => {
  const b = browser({ policy: { MaxTabs: 1 }, count: 1, local: { limitNoticeShown: true } });
  await b.chrome.runtime.onInstalled.emit({ reason: "update" });
  await b.open();
  assert.equal(b.state.notifications.length, 0);
  b.startWorker();
  await b.chrome.runtime.onStartup.emit();
  await b.open();
  assert.equal(b.state.notifications.length, 1);
});

test("a failed session reset suppresses notices without interrupting tab enforcement", async () => {
  const b = browser({ policy: { MaxTabs: 1 }, count: 1, local: { limitNoticeShown: true, lastKnownMaxTabs: 1 } });
  await b.idle();
  b.state.localWriteError = true;
  await b.chrome.runtime.onStartup.emit();
  await b.open();
  assert.equal(b.state.notifications.length, 0);
  assert.equal(b.state.tabs.length, 1);
  assert.equal(b.state.local.lastKnownMaxTabs, 1);
});

test("notification failure cannot stop enforcement or cause repeated notification attempts", async () => {
  const b = browser({ policy: { MaxTabs: 1 }, count: 1 });
  b.state.notificationError = true;
  await b.open();
  b.startWorker();
  await b.open();
  assert.equal(b.state.tabs.length, 1);
  assert.equal(b.state.notificationAttempts, 1);
});

test("unavailable local persistence suppresses notifications instead of risking spam", async () => {
  for (const failure of ["localReadError", "localWriteError"]) {
    const b = browser({ policy: { MaxTabs: 1 }, count: 1 });
    b.state[failure] = true;
    await b.open();
    b.startWorker();
    await b.open();
    assert.equal(b.state.tabs.length, 1);
    assert.equal(b.state.notifications.length, 0);
  }
});

test("diagnostics report current tabs, district policy source, and version without changing tabs", async () => {
  const b = browser({ policy: { MaxTabs: 7 }, count: 4 });
  const result = await b.diagnostics();
  assert.equal(result.openTabs, 4);
  assert.equal(result.maxTabs, 7);
  assert.equal(result.policySource, "managed");
  assert.equal(result.policyReadFailed, false);
  assert.equal(result.version, b.chrome.runtime.getManifest().version);
  assert.equal(b.state.tabs.length, 4);
  assert.equal(b.state.notifications.length, 0);
  assert.deepEqual(await b.chrome.runtime.onMessage.emit({ type: "getDiagnostics" }, { id: "another-extension" }, () => assert.fail()), [false]);
});

test("diagnostics return an error response when tab queries fail", async () => {
  const b = browser();
  b.state.queryError = true;
  assert.match((await b.diagnostics()).error, /temporarily unavailable/);
  b.state.queryError = false;
  assert.equal((await b.diagnostics()).openTabs, 0);
});

test("API failures do not prevent checks on subsequent new tabs", async () => {
  for (const failure of ["queryError", "removeError"]) {
    const b = browser({ count: 10 });
    await b.idle();
    b.state[failure] = true;
    await b.open();
    assert.equal(b.state.tabs.length, 11);
    b.state[failure] = false;
    const next = await b.open();
    assert.deepEqual(b.state.removed, [next]);
    assert.ok(b.state.errors.length > 0);
  }
});

test("manifest references exist and Admin JSON matches the managed schema", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "extension/manifest.json")));
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(manifest.permissions, ["storage", "notifications", "enterprise.deviceAttributes"]);
  assert.equal(manifest.host_permissions, undefined);
  const schema = JSON.parse(fs.readFileSync(path.join(root, "extension", manifest.storage.managed_schema)));
  assert.equal(schema.type, "object");
  assert.equal(schema.additionalProperties, undefined);
  const policy = JSON.parse(fs.readFileSync(path.join(root, "policy/google-admin.json")));
  assert.equal(typeof policy.MaxTabs.Value, "number");
  assert.ok(policy.MaxTabs.Value >= schema.properties.MaxTabs.minimum);
  assert.ok(policy.MaxTabs.Value <= schema.properties.MaxTabs.maximum);
  assert.equal(manifest.name, "HSD Tab Limit");
  for (const filename of [manifest.background.service_worker, manifest.action.default_popup, "popup.js", "popup.css", ...Object.values(manifest.icons)]) {
    assert.ok(fs.existsSync(path.join(root, "extension", filename)), filename);
  }
});
