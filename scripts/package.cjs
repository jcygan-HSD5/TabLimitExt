"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");

const root = path.resolve(__dirname, "..");
const extension = path.join(root, "extension");
const manifest = JSON.parse(fs.readFileSync(path.join(extension, "manifest.json")));
const destination = path.join(root, "dist", `in-house-tab-limit-${manifest.version}.zip`);
fs.mkdirSync(path.dirname(destination), { recursive: true });
fs.rmSync(destination, { force: true });
// Keep documentation, tests, and Admin console policy out of the upload ZIP.
execFileSync("zip", ["-q", "-r", destination, ".", "-x", "*.DS_Store"], {
  cwd: extension,
  stdio: "inherit"
});
console.log(destination);

// Build a separate administrator handoff kit. The inner ZIP is the only file
// to upload as the extension; supporting files stay out of the runtime package.
const kit = path.join(root, "dist", `google-admin-deployment-${manifest.version}`);
fs.rmSync(kit, { recursive: true, force: true });
fs.mkdirSync(kit, { recursive: true });
const copies = [
  [destination, path.basename(destination)],
  [path.join(root, "policy/google-admin.json"), "google-admin.json"],
  [path.join(root, "policy/google-admin.json"), "google-admin.txt"],
  [path.join(root, "deployment/GOOGLE-ADMIN.md"), "GOOGLE-ADMIN.md"],
  [path.join(root, "deployment/WEB-STORE-LISTING.md"), "WEB-STORE-LISTING.md"],
  [path.join(root, "PRIVACY.md"), "PRIVACY.md"],
  [path.join(extension, "icons/icon128.png"), "icon128.png"],
  [path.join(root, "deployment/SCREENSHOT.md"), "SCREENSHOT.md"]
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
execFileSync("zip", ["-q", "-r", kitArchive, "."], { cwd: kit, stdio: "inherit" });
console.log(kitArchive);
