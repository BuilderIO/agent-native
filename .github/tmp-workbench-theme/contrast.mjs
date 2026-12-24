// How well a text stands out from what is behind it, from the colors in the app and from the pixels on screen.
import { inflateSync } from "node:zlib";

/** The usual lower limit for normal text (WCAG AA). */
export const limit = 4.5;

const luminance = (color) => {
  const [r, g, b] = color.map((value) => {
    const part = value / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export function ratio(a, b) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

/** The pixels of a PNG as the browser makes it: 8 bits, not interlaced, with or without transparency. */
export function pixels(png) {
  if (png.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") throw Error("png");
  let width, height, channels;
  const parts = [];
  for (let at = 8; at < png.length; ) {
    const length = png.readUInt32BE(at);
    const type = png.toString("latin1", at + 4, at + 8);
    const data = png.subarray(at + 8, at + 8 + length);
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      channels = { 2: 3, 6: 4 }[data[9]];
      if (data[8] !== 8 || !channels || data[12]) throw Error("png");
    } else if (type === "IDAT") parts.push(data);
    at += length + 12;
  }
  const raw = inflateSync(Buffer.concat(parts));
  const line = width * channels;
  if (raw.length !== height * (line + 1)) throw Error("png");
  const out = Buffer.alloc(height * line);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (line + 1)];
    for (let x = 0; x < line; x++) {
      const left = x >= channels ? out[y * line + x - channels] : 0;
      const up = y ? out[(y - 1) * line + x] : 0;
      const corner = y && x >= channels ? out[(y - 1) * line + x - channels] : 0;
      let add = 0;
      if (filter === 1) add = left;
      else if (filter === 2) add = up;
      else if (filter === 3) add = (left + up) >> 1;
      else if (filter === 4) {
        const guess = left + up - corner;
        const [a, b, c] = [left, up, corner].map((one) => Math.abs(guess - one));
        add = a <= b && a <= c ? left : b <= c ? up : corner;
      } else if (filter) throw Error("png");
      out[y * line + x] = raw[y * (line + 1) + 1 + x] + add;
    }
  }
  const colors = new Map();
  for (let i = 0; i < out.length; i += channels) {
    const key = (out[i] << 16) | (out[i + 1] << 8) | out[i + 2];
    colors.set(key, (colors.get(key) ?? 0) + 1);
  }
  return colors;
}
/** What is really on screen where a text is: the most common color is its ground, and the strongest other one its ink. */
export function painted(png) {
  const colors = pixels(png);
  const color = (key) => [key >> 16, (key >> 8) & 255, key & 255];
  const ground = color([...colors].sort((a, b) => b[1] - a[1])[0][0]);
  return { ground, ink: Math.max(...[...colors.keys()].map((key) => ratio(color(key), ground))) };
}

const round = (value) => Math.round(value * 100) / 100;
/**
 * One text in one window. `ratio` is the lowest of its colors. `measured` says that the numbers can be trusted: the text is
 * there, all its colors are known, and the ground that the app's styles name is the one on screen.
 */
export function judge(found, picture) {
  if (!found?.colors?.length || !picture) return { measured: false, readable: false };
  // Where a picture is behind a text, its ground is the one on screen.
  const colors = found.colors.map(({ text, ground, ink }) =>
    ink ? { text: ink.slice(0, 3).map((value, i) => value * ink[3] + picture.ground[i] * (1 - ink[3])), ground: picture.ground } : { text, ground },
  );
  const known = colors.every(({ text, ground }) => text && ground);
  const low = known ? Math.min(...colors.map(({ text, ground }) => ratio(text, ground))) : 0;
  const measured = known && colors.some(({ ground }) => ratio(ground, picture.ground) <= 1.15);
  return {
    measured,
    // The ink on screen is a little weaker than its color, because the edges of letters are smoothed.
    readable: measured && low >= limit && picture.ink >= 3,
    ratio: round(low),
    ink: round(picture.ink),
  };
}
