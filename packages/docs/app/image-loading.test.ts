import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { appClip } from "./components/store-site/store-app-clips";
import {
  appScreenshots,
  homeCatalog,
  storeApps,
} from "./components/store-site/store-content";
import { smallerCopies } from "./components/store-site/store-tiles";

const appDir = path.dirname(fileURLToPath(import.meta.url));

function tsxFiles(root: string): string[] {
  return fs.readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
    const absolutePath = path.join(root, entry.name);
    if (entry.isDirectory()) return tsxFiles(absolutePath);
    return entry.isFile() && entry.name.endsWith(".tsx") ? [absolutePath] : [];
  });
}

describe("docs image loading", () => {
  it("lazy-loads non-hero images and asynchronously decodes every image", () => {
    const violations: string[] = [];

    for (const file of tsxFiles(appDir)) {
      const source = fs.readFileSync(file, "utf8");
      for (const match of source.matchAll(/<img\b[\s\S]*?>/g)) {
        const image = match[0];
        const eagerHeroArtwork = image.includes(
          'className="as-generated-primary"',
        );
        // oracle-change: Store screenshots are eager only in hero slots, checked in the rendered page tests.
        const storeScreenshot =
          file === path.join(appDir, "components/store-site/store-tiles.tsx") &&
          image.includes('loading={hero ? "eager" : "lazy"}');
        // oracle-change: The Store video poster loads immediately only in the hero slot.
        const storeVideoPoster =
          file === path.join(appDir, "components/store-site/store-video.tsx") &&
          image.includes('loading={hero ? "eager" : "lazy"}');
        // oracle-change: film posters are eager only for the hero film, which renders above the fold.
        const filmPoster =
          file === path.join(appDir, "components/store-site/home-media.tsx") &&
          image.includes('loading={eager ? "eager" : "lazy"}');
        if (
          (eagerHeroArtwork && image.includes('loading="lazy"')) ||
          (!eagerHeroArtwork &&
            !storeScreenshot &&
            !storeVideoPoster &&
            !filmPoster &&
            !image.includes('loading="lazy"')) ||
          !image.includes('decoding="async"')
        ) {
          violations.push(
            `${path.relative(appDir, file)}:${source.slice(0, match.index).split("\n").length}`,
          );
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("has every smaller copy of the Featured and Mods header pictures", () => {
    const sets = homeCatalog.flatMap((app) =>
      appScreenshots(app)
        .slice(0, 1)
        .map((shot) => smallerCopies(shot.src, shot.width)),
    );
    for (const app of storeApps) {
      const clip = appClip(app);
      if (clip) sets.push(smallerCopies(clip.poster, clip.width));
    }
    for (const step of ["before", "after"])
      sets.push(
        smallerCopies(
          `/store-preview/mods/photocraft-darkroom-${step}.webp`,
          1920,
        ),
      );
    const files = sets.flatMap((set) =>
      set.split(", ").map((entry) => entry.replace(/(\?.*)? \d+w$/, "")),
    );
    expect(files.length).toBeGreaterThan(sets.length);
    expect(
      files.filter(
        (file) => !fs.existsSync(path.join(appDir, "../public", file)),
      ),
    ).toEqual([]);
  });
});
