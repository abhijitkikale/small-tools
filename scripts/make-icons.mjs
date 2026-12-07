// Draws the Small Tools app icon (a tape-yellow tile with an ink ruler) as PNG files, no dependencies.
// Usage: node scripts/make-icons.mjs
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'icons');
mkdirSync(out, { recursive: true });

const YELLOW = [255, 194, 14];
const INK = [22, 24, 26];

// u, v in 0..1. Everything important sits inside the central 60% so the maskable crop is safe.
function sample(u, v) {
  const x0 = 0.2, x1 = 0.8, y0 = 0.385, y1 = 0.615, r = 0.03;
  let inRuler = u >= x0 && u <= x1 && v >= y0 && v <= y1;
  if (inRuler) {
    const cx = u < x0 + r ? x0 + r : u > x1 - r ? x1 - r : u;
    const cy = v < y0 + r ? y0 + r : v > y1 - r ? y1 - r : v;
    if ((u - cx) ** 2 + (v - cy) ** 2 > r * r) inRuler = false;
  }
  if (!inRuler) return YELLOW;
  for (let k = 1; k <= 8; k++) {
    const tx = x0 + ((x1 - x0) * k) / 9;
    const len = k % 2 === 0 ? 0.115 : 0.062;
    if (Math.abs(u - tx) <= 0.0075 && v <= y0 + len) return YELLOW;
  }
  return INK;
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
};

function png(size) {
  const stride = size * 4 + 1;
  const raw = Buffer.alloc(stride * size);
  const N = 3; // 3x3 supersampling for clean edges
  for (let y = 0; y < size; y++) {
    raw[y * stride] = 0;
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0;
      for (let sy = 0; sy < N; sy++) for (let sx = 0; sx < N; sx++) {
        const c = sample((x + (sx + 0.5) / N) / size, (y + (sy + 0.5) / N) / size);
        r += c[0]; g += c[1]; b += c[2];
      }
      const o = y * stride + 1 + x * 4;
      raw[o] = Math.round(r / (N * N)); raw[o + 1] = Math.round(g / (N * N)); raw[o + 2] = Math.round(b / (N * N)); raw[o + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

for (const [name, size] of [['icon-180.png', 180], ['icon-192.png', 192], ['icon-512.png', 512], ['icon-maskable-512.png', 512]]) {
  writeFileSync(join(out, name), png(size));
  console.log('wrote icons/' + name);
}
