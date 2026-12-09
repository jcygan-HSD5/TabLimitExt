"use strict";

const fs = require("node:fs");
const path = require("node:path");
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
