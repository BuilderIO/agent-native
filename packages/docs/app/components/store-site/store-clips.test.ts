import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { expect, it } from "vitest";

import { reviews, reviewSections } from "./guides";
import { appClip } from "./store-app-clips";
import { apps, appScreenshots } from "./store-content";
import { mods, modVideo } from "./store-mods-data";

function missingFiles(files: string[]) {
  return files.filter(
    (src) =>
      !existsSync(
        resolve(import.meta.dirname, "../../../public" + src.split("?")[0]),
      ),
  );
}

it("finds the file behind every Store clip", () => {
  const files = [
    ...mods.flatMap((mod) => {
      const clip = modVideo(mod);
      return clip ? [clip.src, ...(clip.alone ? [clip.alone.poster] : [])] : [];
    }),
    ...apps.flatMap((app) => {
      const clip = appClip(app);
      return clip ? [clip.src, clip.poster] : [];
    }),
    ...reviews
      .flatMap((review) => [review, ...reviewSections(review)])
      .flatMap((part) => {
        const clip = "clip" in part ? part.clip : undefined;
        return clip ? [clip.src, clip.poster] : [];
      }),
  ];
  expect(missingFiles(files)).toEqual([]);
});

it("gives every app clip the shape of the picture it replaces", () => {
  const misshapen = apps.filter((app) => {
    const clip = appClip(app);
    if (!clip) return false;
    const shot = appScreenshots(app).at(0);
    if (!shot) return true;
    const ratio = clip.width / clip.height / (shot.width / shot.height);
    return Math.abs(ratio - 1) > 0.01;
  });
  expect(misshapen.map(({ id }) => id)).toEqual([]);
});
