import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { expect, it } from "vitest";

import { alternativesGuide, reviews, reviewSections } from "./guides";
import { alternatives } from "./store-alternatives-data";
import { appClip } from "./store-app-clips";
import { appPictures } from "./store-app-pictures";
import { apps, isListed } from "./store-content";
import { mods, modVideo } from "./store-mods-data";

function missingFiles(files: string[]) {
  return files.filter(
    (src) =>
      !existsSync(
        resolve(import.meta.dirname, "../../../public" + src.split("?")[0]),
      ),
  );
}

/** Clips in the galleries and app sections of guides and reviews. */
const guideClips = [
  ...reviews.flatMap(({ slides }) => slides.map(({ clip }) => clip)),
  ...alternatives.flatMap(({ slug }) =>
    Object.values(alternativesGuide(slug)?.apps ?? {}).flatMap(
      ({ slides = [], review }) => [
        review?.clip,
        ...slides.map(({ clip }) => clip),
      ],
    ),
  ),
].flatMap((clip) => clip ?? []);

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
    ...guideClips.flatMap(({ src, poster }) => [src, poster]),
  ];
  expect(missingFiles(files)).toEqual([]);
});

/** Reads a WebP or PNG still's real size from its header. */
function stillSize(src: string) {
  const bytes = readFileSync(
    resolve(import.meta.dirname, "../../../public" + src.split("?")[0]),
  );
  if (bytes.toString("latin1", 1, 4) === "PNG")
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  const chunk = bytes.toString("latin1", 12, 16);
  if (bytes.toString("latin1", 8, 12) === "WEBP") {
    if (chunk === "VP8X")
      return {
        width: bytes.readUIntLE(24, 3) + 1,
        height: bytes.readUIntLE(27, 3) + 1,
      };
    if (chunk === "VP8L") {
      const bits = bytes.readUInt32LE(21);
      return {
        width: (bits & 0x3fff) + 1,
        height: ((bits >> 14) & 0x3fff) + 1,
      };
    }
    if (chunk === "VP8 ")
      return {
        width: bytes.readUInt16LE(26) & 0x3fff,
        height: bytes.readUInt16LE(28) & 0x3fff,
      };
  }
  throw new Error(`Can't read the size of ${src}`);
}

// The still shows until the clip starts, so a still of another shape makes the
// page jump. The clip itself may differ from the listing picture it replaces.
it("gives every clip's still the clip's own shape", () => {
  const stills = [
    ...apps.flatMap((app) => {
      const clip = appClip(app);
      return clip ? [{ clip, still: clip.poster }] : [];
    }),
    ...mods.flatMap((mod) => {
      const clip = modVideo(mod);
      return clip?.alone ? [{ clip, still: clip.alone.poster }] : [];
    }),
    ...guideClips.map((clip) => ({ clip, still: clip.poster })),
    ...apps.flatMap(appPictures).map(({ src, width = 0, height = 0 }) => ({
      clip: { width, height },
      still: src,
    })),
  ];
  expect(stills.length).toBeGreaterThan(0);
  const misshapen = stills.filter(({ clip, still }) => {
    const size = stillSize(still);
    return (
      Math.abs(clip.width / clip.height / (size.width / size.height) - 1) > 0.01
    );
  });
  expect(misshapen.map(({ still }) => still)).toEqual([]);
});

it("says the Store installs the web edition only for apps it installs", () => {
  const wrong = apps.filter(
    (app) =>
      !isListed(app.id) &&
      appPictures(app).some(({ note }) => note === "macApp"),
  );
  expect(wrong.map(({ id }) => id)).toEqual([]);
});
