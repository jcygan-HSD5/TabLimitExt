"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");
const { verifyCrx } = require("./verify-crx.cjs");

const root = path.resolve(__dirname, "..");
const extension = path.join(root, "extension");
const manifest = JSON.parse(fs.readFileSync(path.join(extension, "manifest.json")));
const config = JSON.parse(fs.readFileSync(path.join(root, "deployment/admin-console-values.json")));
const keyPath = process.env.TAB_LIMIT_KEY_PATH || path.join(root, ".signing/tab-limit.pem");
const chrome = process.env.CHROME_BINARY || (process.platform === "darwin"
  ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" : "google-chrome");
if (!fs.existsSync(keyPath)) {
  throw new Error("Restore the existing .signing/tab-limit.pem or set TAB_LIMIT_KEY_PATH. Keep the same key to preserve the deployed extension ID.");
}
const publicKey = crypto.createPublicKey(fs.readFileSync(keyPath)).export({ type: "spki", format: "der" });
const id = crypto.createHash("sha256").update(publicKey).digest().subarray(0, 16)
  .toString("hex").replace(/[0-9a-f]/g, (digit) => String.fromCharCode(97 + parseInt(digit, 16)));
if (id !== config.extensionId || publicKey.toString("base64") !== manifest.key ||
    manifest.version !== config.version || manifest.update_url !== config.updateUrl) {
  throw new Error("Package key, manifest, and deployment values must describe the same extension ID, version, and update URL.");
}

const dist = path.join(root, "dist");
fs.mkdirSync(dist, { recursive: true });
const basename = `in-house-tab-limit-${manifest.version}`;
const zipPath = path.join(dist, `${basename}.zip`);
fs.rmSync(zipPath, { force: true });
execFileSync("zip", ["-q", "-X", "-r", zipPath, ".", "-x", "*.DS_Store"], { cwd: extension });

// Chrome handles CRX3 packaging. The private key stays outside every artifact.
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "tab-limit-package-"));
const crxPath = path.join(dist, `${basename}.crx`);
try {
  const staging = path.join(temporary, "extension");
  fs.cpSync(extension, staging, { recursive: true });
  execFileSync(chrome, [
    `--pack-extension=${staging}`,
    `--pack-extension-key=${keyPath}`,
    `--user-data-dir=${path.join(temporary, "profile")}`,
    "--no-first-run", "--no-default-browser-check", "--no-startup-window"
  ], { timeout: 30000, stdio: "pipe" });
  fs.copyFileSync(`${staging}.crx`, crxPath);
  const verified = verifyCrx(fs.readFileSync(crxPath), manifest.key);
  if (verified.id !== id) throw new Error("Packaged extension ID does not match the Admin Console ID.");
} finally {
  fs.rmSync(temporary, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}

const kit = path.join(dist, `google-admin-deployment-${manifest.version}`);
fs.rmSync(kit, { recursive: true, force: true });
fs.mkdirSync(kit, { recursive: true });
const copies = [
  [crxPath, path.basename(crxPath)],
  [zipPath, path.basename(zipPath)],
  [path.join(root, "deployment/updates.xml"), "updates.xml"],
  [path.join(root, "deployment/admin-console-values.txt"), "admin-console-values.txt"],
  [path.join(root, "deployment/admin-console-values.json"), "admin-console-values.json"],
  [path.join(root, "policy/google-admin.json"), "google-admin.json"],
  [path.join(root, "policy/google-admin.json"), "google-admin.txt"],
  [path.join(root, "deployment/GOOGLE-ADMIN.md"), "GOOGLE-ADMIN.md"],
  [path.join(root, "PRIVACY.md"), "PRIVACY.md"]
];
const checksums = [];
for (const [source, name] of copies) {
  const data = fs.readFileSync(source);
  fs.writeFileSync(path.join(kit, name), data);
  checksums.push(`${crypto.createHash("sha256").update(data).digest("hex")}  ${name}`);
}
fs.writeFileSync(path.join(kit, "CHECKSUMS.sha256"), checksums.join("\n") + "\n");
const kitArchive = `${kit}.zip`;
fs.rmSync(kitArchive, { force: true });
execFileSync("zip", ["-q", "-X", "-r", kitArchive, "."], { cwd: kit });
console.log(JSON.stringify({ extensionId: id, updateUrl: config.updateUrl, crx: crxPath, zip: zipPath, kit: kitArchive }, null, 2));
