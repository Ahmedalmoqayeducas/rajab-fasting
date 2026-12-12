'use strict';
// Generates the PNG icons (no dependencies): green background + gold crescent.
const zlib = require('zlib');
const fs = require('fs');
const path = require('path');

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// scale: how big the crescent is relative to the canvas; bg: draw the green background; mono: white only on transparent
function draw(size, { scale = 1, bg = true, mono = false, round = 0 }) {
  const SS = 3, N = size * SS;
  const buf = Buffer.alloc(size * size * 4);
  const cx = N / 2, cy = N / 2;
  const R = N * 0.30 * scale;                  // outer circle
  const ox = cx + R * 0.38, oy = cy - R * 0.12, r2 = R * 0.82; // cut-out circle
  const star = { x: cx + R * 0.55, y: cy + R * 0.28, r: R * 0.13 };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let acc = [0, 0, 0, 0];
    for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
      const px = x * SS + sx + 0.5, py = y * SS + sy + 0.5;
      let col = null;
      if (bg) {
        // rounded square mask
        const rr = round * N, ex = Math.max(Math.abs(px - cx) - (N / 2 - rr), 0), ey = Math.max(Math.abs(py - cy) - (N / 2 - rr), 0);
        if (ex * ex + ey * ey <= rr * rr) {
          const t = (px + py) / (2 * N);
          col = [Math.round(15 + 8 * t), Math.round(91 + 30 * t), Math.round(77 + 26 * t), 255];
        }
      }
      const inMoon = (px - cx) ** 2 + (py - cy) ** 2 <= R * R && (px - ox) ** 2 + (py - oy) ** 2 > r2 * r2;
      const inStar = (px - star.x) ** 2 + (py - star.y) ** 2 <= star.r * star.r;
      if (inMoon || inStar) col = mono ? [255, 255, 255, 255] : [233, 196, 106, 255];
      if (col) { acc[0] += col[0] * col[3]; acc[1] += col[1] * col[3]; acc[2] += col[2] * col[3]; acc[3] += col[3]; }
    }
    const o = (y * size + x) * 4, a = acc[3];
    if (a > 0) { buf[o] = Math.round(acc[0] / a); buf[o + 1] = Math.round(acc[1] / a); buf[o + 2] = Math.round(acc[2] / a); buf[o + 3] = Math.round(a / (SS * SS)); }
  }
  return png(size, size, buf);
}

const out = path.join(__dirname, '..', 'public', 'icons');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'icon-192.png'), draw(192, { round: 0.22 }));
fs.writeFileSync(path.join(out, 'icon-512.png'), draw(512, { round: 0.22 }));
fs.writeFileSync(path.join(out, 'icon-180.png'), draw(180, { round: 0 }));            // iOS rounds it itself
fs.writeFileSync(path.join(out, 'icon-maskable-512.png'), draw(512, { scale: 0.8, round: 0 })); // full bleed + safe zone
fs.writeFileSync(path.join(out, 'badge-96.png'), draw(96, { bg: false, mono: true }));
console.log('icons written');
