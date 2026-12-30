import crypto from "node:crypto";
import fs from "node:fs";
const file = process.argv[2];
const buf = fs.readFileSync(file);
let o = 0;
const u8 = () => buf[o++];
const u16 = () => {
  const v = buf.readUInt16BE(o);
  o += 2;
  return v;
};
const i16 = () => {
  const v = buf.readInt16BE(o);
  o += 2;
  return v;
};
const u32 = () => {
  const v = buf.readUInt32BE(o);
  o += 4;
  return v;
};
const i32 = () => {
  const v = buf.readInt32BE(o);
  o += 4;
  return v;
};
const sig = () => {
  const s = buf.toString("latin1", o, o + 4);
  o += 4;
  return s;
};
const out = {
  file,
  bytes: buf.length,
  sha256: crypto.createHash("sha256").update(buf).digest("hex"),
};
out.signature = sig();
out.version = u16();
o += 6;
out.channels = u16();
out.rows = u32();
out.cols = u32();
out.depth = u16();
const mode = u16();
out.colorMode =
  {
    0: "Bitmap",
    1: "Grayscale",
    2: "Indexed",
    3: "RGB",
    4: "CMYK",
    7: "Multichannel",
    8: "Duotone",
    9: "Lab",
  }[mode] ?? mode;
const cmdLen = u32();
o += cmdLen;
const irLen = u32();
o += irLen;
const lmLen = u32();
out.layerMaskInfoBytes = lmLen;
if (lmLen > 0) {
  const liLen = out.version === 2 ? Number(buf.readBigUInt64BE(o)) : u32();
  if (out.version === 2) o += 8;
  const liEnd = o + liLen;
  let count = i16();
  out.layerCountSigned = count;
  count = Math.abs(count);
  const layers = [];
  for (let i = 0; i < count; i++) {
    const start = o;
    const top = i32(),
      left = i32(),
      bottom = i32(),
      right = i32();
    const nch = u16();
    const chans = [];
    for (let c = 0; c < nch; c++) {
      const id = i16();
      const len = out.version === 2 ? Number(buf.readBigUInt64BE(o)) : u32();
      if (out.version === 2) o += 8;
      chans.push({ id, len });
    }
    if (sig() !== "8BIM") throw new Error("Invalid blend mode signature");
    const blendKey = sig();
    o += 4;
    const extraLen = out.version === 2 ? Number(buf.readBigUInt64BE(o)) : u32();
    if (out.version === 2) o += 8;
    const extraEnd = o + extraLen;
    const maskLen = u32();
    let mask = null;
    if (maskLen > 0) {
      const mEnd = o + maskLen;
      const mt = i32(),
        ml = i32(),
        mb = i32(),
        mr = i32();
      const def = u8();
      const flags = u8();
      mask = {
        top: mt,
        left: ml,
        bottom: mb,
        right: mr,
        defaultColor: def,
        flags,
        enabled: !(flags & 2),
        fromUserMask: !!(flags & 16),
        len: maskLen,
      };
      o = mEnd;
    }
    const blendRangeLen = u32();
    o += blendRangeLen;
    const nameLen = u8();
    const name = buf.toString("latin1", o, o + nameLen);
    o += nameLen;
    o += (4 - ((1 + nameLen) % 4)) % 4;
    const extraKeys = [];
    while (o + 12 <= extraEnd) {
      const kSig = sig();
      if (!["8BIM", "PHUT", "8B64", "MeSa"].includes(kSig)) {
        extraKeys.push({ badSig: kSig, at: o - 4 });
        break;
      }
      const key = sig();
      const kLen = out.version === 2 ? Number(buf.readBigUInt64BE(o)) : u32();
      if (out.version === 2) o += 8;
      let textHint = null;
      if (key === "TySh" || key === "Txt2") {
        const region = buf.toString("latin1", o, Math.min(o + kLen, o + 8192));
        textHint = (region.match(/[ -~]{4,}/g) || []).slice(0, 10);
      }
      extraKeys.push({ key, len: kLen, ...(textHint ? { textHint } : {}) });
      o += kLen;
      if (kLen % 2) o += 1;
    }
    o = extraEnd;
    layers.push({
      index: i,
      start,
      name,
      bounds: { top, left, bottom, right, w: right - left, h: bottom - top },
      channelIds: chans.map((c) => c.id),
      blendKey,
      hasMask: !!mask,
      mask,
      extraKeys,
    });
  }
  out.layers = layers;
  out.layerInfoEnd = liEnd;
  out.parsedAt = o;
}
console.log(JSON.stringify(out, null, 2));
