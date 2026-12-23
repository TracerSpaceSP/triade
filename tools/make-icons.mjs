// Desenha o ícone (anilha inclinada, borda em gradiente) e grava os PNGs, sem dependências.
import { deflateSync, crc32 } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const GROUND = [245, 238, 224], INK = [0, 0, 0], ORCHID = [240, 172, 209], LIME = [228, 253, 183];
const TILT = (-28 * Math.PI) / 180;
const inside = (x, y, a, b) => (x / a) ** 2 + (y / b) ** 2 < 1;

function colorAt(px, py, scale) {
  const x0 = ((px - 0.5) / scale) * 200, y0 = ((py - 0.5) / scale) * 200;
  const x = x0 * Math.cos(TILT) + y0 * Math.sin(TILT);
  const y = -x0 * Math.sin(TILT) + y0 * Math.cos(TILT) + 14;
  const hole = inside(x, y, 54, 27);
  if (inside(x, y, 98, 55) && !hole) return INK;
  if (hole && inside(x, y - 28, 54, 27)) return null;
  if (!inside(x, y, 98, 55) && !inside(x, y - 28, 98, 55) && !(Math.abs(x) < 98 && y > 0 && y < 28)) return null;
  const t = Math.min(1, Math.max(0, (x + 98) / 196));
  return ORCHID.map((c, i) => c + (LIME[i] - c) * t);
}

function png(size, scale, background) {
  const SS = 4;
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const sum = [0, 0, 0, 0];
    for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) {
      const c = colorAt((x + (i + 0.5) / SS) / size, (y + (j + 0.5) / SS) / size, scale) ?? background;
      if (c) { sum[0] += c[0]; sum[1] += c[1]; sum[2] += c[2]; sum[3] += 1; }
    }
    const at = y * (size * 4 + 1) + 1 + x * 4;
    if (sum[3]) for (let k = 0; k < 3; k++) raw[at + k] = Math.round(sum[k] / sum[3]);
    raw[at + 3] = Math.round((sum[3] / (SS * SS)) * 255);
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const out = (name, data) => writeFileSync(new URL(`../icons/${name}`, import.meta.url), data);
for (const [name, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['maskable-512.png', 512]]) out(name, png(size, 0.68, GROUND));
