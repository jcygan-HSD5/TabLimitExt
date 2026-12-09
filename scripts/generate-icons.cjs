"use strict";

const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");
const folder = path.resolve(__dirname, "../extension/icons");

function crc32(data) {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(name, data) {
  const type = Buffer.from(name);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([type, data])));
  return Buffer.concat([length, type, data, crc]);
}
function rounded(x, y, left, top, width, height, radius) {
  if (x < left || x > left + width || y < top || y > top + height) return false;
  const dx = Math.max(left + radius - x, 0, x - (left + width - radius));
  const dy = Math.max(top + radius - y, 0, y - (top + height - radius));
  return dx * dx + dy * dy <= radius * radius;
}
function pixel(x, y) {
  if (!rounded(x, y, 0, 0, 1, 1, 0.18)) return [0, 0, 0, 0];
  let color = [21, 21, 23, 255];
  if (rounded(x, y, 0.24, 0.19, 0.57, 0.39, 0.05)) color = [197, 36, 54, 255];
  if (rounded(x, y, 0.18, 0.32, 0.64, 0.37, 0.05)) color = [153, 153, 163, 255];
  if (rounded(x, y, 0.12, 0.45, 0.74, 0.36, 0.05)) color = [245, 245, 247, 255];
  if (rounded(x, y, 0.19, 0.54, 0.60, 0.18, 0.02)) color = [21, 21, 23, 255];
  return color;
}

fs.mkdirSync(folder, { recursive: true });
for (const size of [16, 32, 48, 128]) {
  const margin = size === 128 ? 16 : 0;
  const artwork = size - margin * 2;
  const scanlines = [];
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(1 + size * 4);
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0, 0];
      for (let sy = 0; sy < 4; sy++) for (let sx = 0; sx < 4; sx++) {
        const color = pixel((x + (sx + 0.5) / 4 - margin) / artwork, (y + (sy + 0.5) / 4 - margin) / artwork);
        for (let channel = 0; channel < 4; channel++) sum[channel] += color[channel];
      }
      for (let channel = 0; channel < 4; channel++) row[1 + x * 4 + channel] = Math.round(sum[channel] / 16);
    }
    scanlines.push(row);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0); header.writeUInt32BE(size, 4); header[8] = 8; header[9] = 6;
  fs.writeFileSync(path.join(folder, `icon${size}.png`), Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header), chunk("IDAT", zlib.deflateSync(Buffer.concat(scanlines))), chunk("IEND", Buffer.alloc(0))
  ]));
}
