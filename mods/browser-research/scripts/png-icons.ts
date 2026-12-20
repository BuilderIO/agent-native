import * as NodeZlib from "node:zlib";

import { required } from "../src/shared/required.ts";

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    c = required(CRC_TABLE[(c ^ required(bytes[i])) & 0xff]) ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Buffer {
  const typeBytes = Buffer.from(type, "ascii");
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBytes, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([len, typeBytes, data, crcBuf]);
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function insideRoundedRect(
  x: number,
  y: number,
  size: number,
  margin: number,
  radius: number,
): boolean {
  const min = margin;
  const max = size - margin;
  if (x < min || x > max || y < min || y > max) return false;
  const cx =
    x < min + radius ? min + radius : x > max - radius ? max - radius : x;
  const cy =
    y < min + radius ? min + radius : y > max - radius ? max - radius : y;
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= radius * radius;
}

function insideGlyph(nx: number, ny: number): boolean {
  // Crisp geometric "R" research mark normalized to [0, 1] x [0, 1].
  const stem = nx >= 0.3 && nx <= 0.42 && ny >= 0.24 && ny <= 0.76;
  const topBar = nx >= 0.3 && nx <= 0.62 && ny >= 0.24 && ny <= 0.35;
  const midBar = nx >= 0.3 && nx <= 0.61 && ny >= 0.47 && ny <= 0.57;
  const bowlDx = (nx - 0.57) / 0.14;
  const bowlDy = (ny - 0.405) / 0.165;
  const bowlDist = bowlDx * bowlDx + bowlDy * bowlDy;
  const bowl = nx >= 0.54 && bowlDist <= 1.0 && bowlDist >= 0.28;
  const legExpectedX = 0.45 + (ny - 0.52) * 0.92;
  const leg = ny >= 0.53 && ny <= 0.76 && Math.abs(nx - legExpectedX) <= 0.075;
  return stem || topBar || midBar || bowl || leg;
}

/**
 * Generates a deterministic RGBA PNG badge icon with zero external dependencies.
 */
export function generateDeterministicIconPng(size: number): Buffer {
  const stride = size * 4 + 1;
  const raw = Buffer.alloc(stride * size);
  const margin = size * 0.06;
  const radius = size * 0.22;

  for (let y = 0; y < size; y += 1) {
    const rowOffset = y * stride;
    raw[rowOffset] = 0; // PNG filter type 0 (None)
    for (let x = 0; x < size; x += 1) {
      const px = x + 0.5;
      const py = y + 0.5;
      const idx = rowOffset + 1 + x * 4;

      if (!insideRoundedRect(px, py, size, margin, radius)) {
        raw[idx] = 0;
        raw[idx + 1] = 0;
        raw[idx + 2] = 0;
        raw[idx + 3] = 0;
        continue;
      }

      const nx = px / size;
      const ny = py / size;
      if (insideGlyph(nx, ny)) {
        raw[idx] = 248;
        raw[idx + 1] = 250;
        raw[idx + 2] = 255;
        raw[idx + 3] = 255;
      } else {
        // Subtle vertical gradient in restrained indigo (#4263EB -> #314AC0).
        const t = ny;
        raw[idx] = clampByte(66 - t * 17);
        raw[idx + 1] = clampByte(99 - t * 25);
        raw[idx + 2] = clampByte(235 - t * 43);
        raw[idx + 3] = 255;
      }
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; // deflate
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // non-interlaced

  const idat = NodeZlib.deflateSync(raw, { level: 9 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  return Buffer.concat([
    sig,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}
