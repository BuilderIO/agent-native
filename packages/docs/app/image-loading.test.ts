import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { pictureCopies } from "./components/store-site/store-picture-copies";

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
          !(
            image.includes('decoding="async"') ||
            // oracle-change: The heading's windows decode a sharper copy before showing it.
            ((storeScreenshot || storeVideoPoster) &&
              image.includes("decoding={decoding}"))
          )
        ) {
          violations.push(
            `${path.relative(appDir, file)}:${source.slice(0, match.index).split("\n").length}`,
          );
        }
      }
    }

    expect(violations).toEqual([]);
  });

  // oracle-change: The build makes every smaller copy, so no picture needs its own by hand.
  it("offers thumbnail and phone sizes for comparison samples", () => {
    expect(
      pictureCopies(
        "/store-preview/samples/psd/ngc-photocraft-import.webp",
        1200,
        true,
      ),
    ).toContain(
      "/store-preview/small/240/samples/psd/ngc-photocraft-import.webp 240w",
    );
    expect(
      pictureCopies("/store-preview/samples/lake-compositor.webp", 1300, true),
    ).toContain("/store-preview/small/640/samples/lake-compositor.webp 640w");
  });

  it("offers a finished build's smaller copies and nothing in dev", () => {
    const clip = "/store-preview/apps/figcraft-clip.webp?v=1";
    const small = "/store-preview/small/";
    expect(pictureCopies(clip, 1280)).toBeUndefined();
    expect(pictureCopies(clip, 1280, true)).toBe(
      `${small}240/apps/figcraft-clip.webp?v=1 240w, ${small}640/apps/figcraft-clip.webp?v=1 640w, ${small}1200/apps/figcraft-clip.webp?v=1 1200w`,
    );
    expect(pictureCopies("/store-preview/guides/a.png", 2400, true)).toMatch(
      /small\/1920\/guides\/a\.png\.webp 1920w, \/store-preview\/guides\/a\.png 2400w$/,
    );
    expect(pictureCopies("https://example.com/a.webp", 2400, true)).toBe(
      undefined,
    );
  });
});
