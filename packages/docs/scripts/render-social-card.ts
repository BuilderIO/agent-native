import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

import { Resvg } from "@resvg/resvg-js";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import sharp, { type OverlayOptions } from "sharp";

import { resolveOgFontFiles } from "../../core/src/server/og-fonts";
import { Logo } from "../app/components/website-redesign/ds/logo";
import type { SocialCard } from "./social-cards";

const logo = renderToStaticMarkup(
  createElement(Logo, { width: 188, height: 22 }),
).replaceAll("currentColor", "#FAF9F5");
const fontFiles = resolveOgFontFiles()?.filter(
  (file) =>
    file.includes("Geist-") || file.endsWith("LiberationSans-Regular.ttf"),
);
if (fontFiles?.length !== 3) throw new Error("Missing social card fonts");
export function cardRendererVersion() {
  const renderer = createHash("sha256")
    .update(readFileSync(new URL(import.meta.url)))
    .update(
      readFileSync(
        createRequire(import.meta.url).resolve("@resvg/resvg-js/package.json"),
      ),
    );
  for (const file of font.fontFiles) renderer.update(readFileSync(file));
  return renderer.digest("hex");
}
const version = 4;
const font = { fontFiles, loadSystemFonts: false };
const widths = new Map<string, number>();
const escapeText = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
function svg(body: string, width = 1200, height = 630) {
  return new Resvg(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${body}</svg>`,
    { font },
  );
}

function text(value: string, weight: number, size: number, y: number) {
  return `<text x="56" y="${y}" font-family="Geist, Liberation Sans" font-weight="${weight}" font-size="${size}" letter-spacing="${size * (weight === 600 ? -0.04 : -0.02)}" fill="${weight === 600 ? "#FAF9F5" : "#B9B8B4"}">${escapeText(value)}</text>`;
}
function measure(value: string, weight: number) {
  const key = weight + value;
  let width = widths.get(key);
  if (width === undefined) {
    const bounds = svg(text(value, weight, 100, 120), 8000, 200).getBBox();
    if (!bounds) throw new Error("Cannot measure " + value);
    width = bounds.x - 56 + bounds.width;
    widths.set(key, width);
  }
  return width;
}

export function fitText(value: string, weight: 400 | 600, column = 340) {
  const title = weight === 600;
  const paragraphs = value.split("\n").map((line) => line.trim().split(/\s+/));
  function wrap(limit: number) {
    const lines: string[] = [];
    for (const words of paragraphs) {
      let line = "";
      for (const word of words) {
        if (measure(word, weight) > limit) return;
        const next = line ? line + " " + word : word;
        if (measure(next, weight) > limit) {
          if (title && paragraphs.length > 1) return;
          lines.push(line);
          line = word;
        } else line = next;
      }
      lines.push(line);
    }
    return lines;
  }
  for (const size of title ? [72, 64, 58, 52, 48, 44, 40, 36] : [28, 26, 24]) {
    let lines = wrap((column * 100) / size);
    if (!lines || lines.length > 4) continue;
    for (
      let width = column - 1;
      width > 0 && lines.length > paragraphs.length;
      width--
    ) {
      const narrower = wrap((width * 100) / size);
      if (!narrower || narrower.length !== lines.length) break;
      lines = narrower;
    }
    const step = size * (title ? 1.06 : 1.32);
    return {
      height: lines.length * step,
      draw: (top: number) =>
        lines
          .map((line, i) =>
            text(line, weight, size, top + i * step + (step + size * 0.72) / 2),
          )
          .join(""),
    };
  }
  throw new Error("Cannot fit " + value);
}

export function cardVersion(
  card: SocialCard,
  pictures: Buffer[],
  icon?: Buffer,
) {
  const hash = createHash("sha256").update(
    JSON.stringify([version, card, logo]),
  );
  for (const bytes of pictures) hash.update(bytes);
  if (icon) hash.update(icon);
  return hash.digest("hex");
}

// Color-based trim would remove solid window chrome. Only inspect alpha.
async function fitPicture(input: Buffer, width: number, height: number) {
  const image = sharp(input, { density: 144 });
  const { data, info } = await image
    .clone()
    .ensureAlpha()
    .extractChannel("alpha")
    .raw()
    .toBuffer({ resolveWithObject: true });
  let left = info.width,
    top = info.height,
    right = -1,
    bottom = -1;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      if (data.readUInt8(y * info.width + x) <= 200) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = y;
    }
  }
  if (right < 0) throw new Error("Empty picture");
  return image
    .extract({ left, top, width: right - left + 1, height: bottom - top + 1 })
    .resize(width, height, { fit: "inside" })
    .png()
    .toBuffer({ resolveWithObject: true });
}

export async function renderCard(
  card: SocialCard,
  pictures: Buffer[],
  icon?: Buffer,
) {
  if (!pictures.length) throw new Error("Missing screenshot for " + card.path);
  const title = fitText(card.title, 600);
  const subtitle = card.subtitle ? fitText(card.subtitle, 400) : undefined;
  const height = title.height + (subtitle ? 26 + subtitle.height : 0);
  const y = Math.max(116, (630 - height) / 2);
  if (y + height > 630) throw new Error("Text overflows card");
  const layers: OverlayOptions[] = [];
  let shadows = "";
  const grid = pictures.length === 4;
  const pair = pictures.length === 2;
  for (const [i, input] of pictures.entries()) {
    const w = grid ? 356 : pair ? (i === 0 ? 512 : 592) : 728,
      h = grid ? 227 : pair ? (i === 0 ? 320 : 370) : 534,
      r = grid ? 8 : 12;
    const {
      data,
      info: { width, height },
    } = await fitPicture(input, w, h);
    const left = pair
      ? i === 0
        ? 432
        : 564
      : 432 + (i % 2) * 368 + Math.round((w - width) / (grid ? 2 : 1));
    const top = pair
      ? i === 0
        ? 48
        : 208
      : (grid ? 82 : 48) +
        Math.floor(i / 2) * 239 +
        Math.round((h - height) / 2);
    const rect = `width="${width}" height="${height}" rx="${r}"`;
    shadows += `<rect x="${left}" y="${top + 14}" ${rect} fill="black" opacity=".5" filter="url(#shadow)"/>`;
    const mask = svg(`<rect ${rect}/>`, width, height).render().asPng();
    const border = svg(
      `<rect x=".5" y=".5" width="${width - 1}" height="${height - 1}" rx="${r}" fill="none" stroke="white" stroke-opacity=".2"/>`,
      width,
      height,
    )
      .render()
      .asPng();
    layers.push({
      left,
      top,
      input: await sharp(data)
        .composite([{ input: mask, blend: "dest-in" }, { input: border }])
        .png()
        .toBuffer(),
    });
  }
  if (pair) {
    // Trace the change in the open space between the two windows.
    layers.push({
      left: 957,
      top: 72,
      input: svg(
        `<path d="M10 12 Q104 8 112 104 M83 83 L112 104 L134 75"
          fill="none" stroke="#FAF9F5" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`,
        146,
        118,
      )
        .render()
        .asPng(),
    });
  } else if (icon && !grid) {
    // Straddle the window edge so the badge leaves the working area visible.
    const { data, info } = await fitPicture(icon, 86, 86);
    const mask = svg(
      `<rect width="${info.width}" height="${info.height}" rx="18"/>`,
      info.width,
      info.height,
    )
      .render()
      .asPng();
    const mark = await sharp(data)
      .composite([{ input: mask, blend: "dest-in" }])
      .png()
      .toBuffer();
    const tile = svg(
      '<rect x="2" y="2" width="104" height="104" rx="25" fill="white" stroke="#171717" stroke-width="4"/>',
      108,
      108,
    )
      .render()
      .asPng();
    const shot = layers.at(0);
    if (shot?.left === undefined || shot.top === undefined)
      throw new Error("Missing screenshot position for " + card.path);
    layers.push({
      left: shot.left - 22,
      top: shot.top - 28,
      input: await sharp(tile)
        .composite([{ input: mark, gravity: "centre" }])
        .png()
        .toBuffer(),
    });
  }
  const background = svg(`<defs>
 <filter id="shadow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="16"/></filter>
 </defs><rect width="1200" height="630" fill="#0A0A0A"/>
 <g transform="translate(56 52) scale(1.12)">${logo}</g>
 ${title.draw(y)}${subtitle?.draw(y + title.height + 26) ?? ""}${shadows}`).render();
  return sharp(background.pixels, {
    raw: { width: 1200, height: 630, channels: 4 },
  })
    .composite(layers)
    .jpeg({ quality: 86, chromaSubsampling: "4:4:4" })
    .toBuffer();
}
