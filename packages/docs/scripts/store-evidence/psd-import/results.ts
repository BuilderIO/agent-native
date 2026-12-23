import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

import decoder from "./compositor/results.json" with { type: "json" };
import renders from "./handoff/rerender.json" with { type: "json" };
import saves from "./handoff/results.json" with { type: "json" };
import macApps from "./mac-apps/results.json" with { type: "json" };
import metrics from "./metrics.json" with { type: "json" };

const opened = readFileSync("adobe-open.tsv", "utf8").split("\n");

// Only two pairs exceed 64. Both are opaque RGB, so compositing leaves them unchanged.
function over64(
  id: string,
  pixels: number,
  expectedPeak: number,
  expectedOver8: number,
) {
  if (expectedPeak <= 64) return 0;
  const [a, b] = ["adobe", "web"].map((editor) => {
    const path = `../../../public/store-preview/samples/psd/${id}-${editor}.png`;
    const rgb = execFileSync("ffmpeg", [
      "-v",
      "error",
      "-i",
      path,
      "-pix_fmt",
      "rgb24",
      "-f",
      "rawvideo",
      "-",
    ]);
    assert.equal(rgb.length, pixels * 3, id);
    return rgb;
  });
  let peak = 0,
    over8 = 0,
    count = 0;
  for (let i = 0; i < a.length; i += 3) {
    const delta = Math.max(
      Math.abs(a[i] - b[i]),
      Math.abs(a[i + 1] - b[i + 1]),
      Math.abs(a[i + 2] - b[i + 2]),
    );
    peak = Math.max(peak, delta);
    if (delta > 8) over8++;
    if (delta > 64) count++;
  }
  assert.equal(peak, expectedPeak, id);
  assert.equal(over8, expectedOver8, id);
  return count;
}

const rows = metrics.map((sample) => {
  const { id, depth } = sample;
  const file = id + ".psd";
  const decoded = decoder.results.find((row) => row.file === file);
  const saved = saves.results.find((row) => row.id === id);
  const rendered = renders.find((row) => row.id === id);
  const mac = macApps.find((row) => row.id === id);
  assert(decoded && saved && rendered && mac, id);
  const excluded =
    depth === 32 ? "32-bit" : id === "artboard" ? "crop mismatch" : "";
  const { pixelCount, changedPixels, over8, over8Percent, maxDelta } = sample;
  let counts: (number | string)[] = Array(6).fill("");
  if (!excluded) {
    assert(
      pixelCount &&
        [changedPixels, over8, over8Percent, maxDelta].every(Number.isFinite),
      id,
    );
    counts = [
      pixelCount,
      changedPixels,
      over8,
      Number.isInteger(over8Percent) ? over8Percent.toFixed(1) : over8Percent,
      over64(id, pixelCount, maxDelta, over8),
      maxDelta,
    ];
  } else {
    assert.equal(pixelCount, undefined, id);
  }
  if (depth === 8) assert(rendered.changedPixels != null, id);
  return [
    file,
    depth,
    opened.some((line) => line.startsWith(file + "\topen\t")) ? "yes" : "no",
    sample.photocraftExported ? "yes" : "no",
    decoded.outcome,
    excluded || "compared",
    ...counts,
    saved.opened && saved.marker ? "yes" : "no",
    depth === 32 ? "excluded" : rendered.changedPixels === 0 ? "yes" : "no",
    ...[mac.photocraft, mac.compositor].flatMap((app) => [
      app.opened ? "yes" : "no",
      app.maxDelta ?? "",
      app.returned ? (app.returned.maxDelta ?? "opened") : "",
    ]),
    sample.source,
  ].join(",");
});

console.log(
  "PSD,Bits per channel,Photoshop opened,PhotoCraft exported,Compositor decoder,Cross-editor pixel test,Total pixels,Any channel difference,Over 8,Over 8 percent,Over 64,Peak difference,Photoshop reopened after blank layer,Photoshop rerender exact,PhotoCraft Mac opened,PhotoCraft Mac peak difference,PhotoCraft Mac returned peak difference,Compositor Mac opened,Compositor Mac peak difference,Compositor Mac returned peak difference,Source",
);
console.log(rows.join("\n"));
