import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { deflateSync } from "node:zlib";
export const digest = (data: string | Buffer) =>
  createHash("sha256").update(data).digest("hex");
export async function source(url: string, checksum: string) {
  const bytes = execFileSync(
    "curl",
    [
      "--fail",
      "--silent",
      "--show-error",
      "--location",
      "--retry",
      "2",
      "--max-time",
      "25",
      url,
    ],
    { maxBuffer: 2_000_000 },
  );
  assert.equal(digest(bytes), checksum);
  return bytes.toString("utf8");
}
const mobyUrl =
  "https://raw.githubusercontent.com/GITenberg/Moby-Dick--Or-The-Whale_2701/bdf1948e6cd00963730971e5624e764a35f238c3/2701-0.txt";
export const novel = () =>
  source(
    mobyUrl,
    "baf9b04fcf6e0008f30eaaa6697277751448c1070b20175e0082f28cbb161fd3",
  );
export const tiger = () =>
  source(
    "https://upload.wikimedia.org/wikipedia/commons/f/fd/Ghostscript_Tiger.svg",
    "5211e169283f43ab8ad7ea7998d917d5fbb3c568ac85c1a0217e86792822684d",
  );
const crcTable = Array.from({ length: 256 }, (_, v) => {
  for (let i = 0; i < 8; i++) v = v & 1 ? 0xedb88320 ^ (v >>> 1) : v >>> 1;
  return v >>> 0;
});
function chunk(label: string, data: Buffer) {
  const type = Buffer.from(label),
    out = Buffer.alloc(data.length + 12);
  out.writeUInt32BE(data.length);
  type.copy(out, 4);
  data.copy(out, 8);
  let crc = 0xffffffff;
  for (const v of out.subarray(4, -4))
    crc = crcTable[(crc ^ v) & 255] ^ (crc >>> 8);
  out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, out.length - 4);
  return out;
}
export function image(index: number) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(1024);
  header.writeUInt32BE(1024, 4);
  header[8] = 8;
  header[9] = 2;
  const rowLength = 3073,
    raw = Buffer.alloc(1024 * rowLength);
  const rowA = Buffer.alloc(rowLength),
    rowB = Buffer.alloc(rowLength);
  for (let x = 0; x < 1024; x++) {
    const s = x * 3 + 1,
      ix = Math.floor(x / 128);
    for (const [r, k] of [
      [rowA, 0],
      [rowB, 61],
    ] as const) {
      r[s] = (index + ix * 37 + k) % 256;
      r[s + 1] = (Math.floor(index / 256) * 131 + ix * 19 + k) % 256;
      r[s + 2] = (index * 13 + ix * 11 + k) % 256;
    }
  }
  for (let y = 0; y < 1024; y++)
    (Math.floor(y / 128) % 2 ? rowB : rowA).copy(raw, y * rowLength);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw, { level: 4 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
export function escapeText(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}
