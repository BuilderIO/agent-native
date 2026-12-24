import { createHash } from "node:crypto";
import {
  rmSync,
  copyFileSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { makerWindows } from "../app/components/store-site/guides/maker-windows";
import { agentNativeSocialImageUrl } from "../app/seo";
import { buildAgentWebPages } from "../app/vite-sitemap-plugin";
import { cardVersion, renderCard } from "./render-social-card";
import {
  maxTextSubtitle,
  socialCardPaths,
  socialCards,
  textOnlyKeys,
} from "./social-cards";

const root = fileURLToPath(new URL("../", import.meta.url));
const publicDir = join(root, "public");
const folder = "/store-preview/social/";
const output = join(publicDir, folder);
// Do not republish obsolete artwork from a previous build.
rmSync(output, { recursive: true, force: true });
const read = (src: string) =>
  readFileSync(join(publicDir, src.replace(/\?.*$/, "")));
const manifest: Record<string, string> = {};
const start = performance.now();
let bytes = 0;
let count = 0;
const retiredComparisons: string[] = [];
const cards = Array.from(socialCards(publicDir));
const keys = new Set(cards.map((card) => card.key));
for (const key of textOnlyKeys) {
  if (!keys.has(key)) throw new Error("Unknown text-only social card: " + key);
}
for (const card of cards) {
  try {
    if (card.kept) {
      const jpg = read(card.kept);
      const path = folder + card.key + ".jpg";
      mkdirSync(dirname(join(publicDir, path)), { recursive: true });
      writeFileSync(join(publicDir, path), jpg);
      const hash = createHash("sha256").update(jpg).digest("hex").slice(0, 16);
      manifest[card.path] = path + "?v=" + hash;
      console.log("Kept card", card.path);
      continue;
    }
    if (card.pictures === null) {
      if (!card.subtitle?.trim() || card.subtitle.length > maxTextSubtitle) {
        throw new Error(
          `Expected a subtitle of 1–${maxTextSubtitle} characters for ${card.path}`,
        );
      }
      manifest[card.path] = agentNativeSocialImageUrl(
        card.title,
        card.subtitle,
      );
      if (card.path.startsWith("/apps/alternatives/"))
        retiredComparisons.push(card.key);
      console.log("Text card", card.path);
      continue;
    }
    const maker = card.pictures.find((src) => makerWindows.has(src));
    if (maker) throw new Error("Maker picture on a share card: " + maker);
    const pictures = card.pictures.map(read);
    const icon = card.icon ? read(card.icon) : undefined;
    const hash = cardVersion(card, pictures, icon);
    const jpg = await renderCard(card, pictures, icon);
    const path = folder + card.key + ".jpg";
    const file = join(publicDir, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, jpg);
    manifest[card.path] = path + "?v=" + hash;
    bytes += jpg.length;
    count++;
  } catch (error) {
    throw new Error("Failed to build social card for " + card.path, {
      cause: error,
    });
  }
}
for (const path of socialCardPaths(buildAgentWebPages(root))) {
  if (!manifest[path]) throw new Error("Missing social card for " + path);
}
// Keep old comparison links alive while their new shares use the text endpoint.
for (const key of retiredComparisons) {
  copyFileSync(join(output, "index.jpg"), join(output, key + ".jpg"));
}
// Legacy links for the retired report and individual benchmark pages.
for (const key of [
  "report",
  ..."brave codeedit compositor dbeaver deckcraft excalidraw figcraft gridcraft lapce mermaid opencode-vs-t3-code opencode openpencil photoshop vs-code-oss wordcraft zed"
    .split(" ")
    .map((id) => "benchmarks/" + id),
]) {
  copyFileSync(
    join(output, "benchmarks/index.jpg"),
    join(output, key + ".jpg"),
  );
}
mkdirSync(join(root, ".generated"), { recursive: true });
writeFileSync(
  join(root, ".generated/social-cards.json"),
  JSON.stringify(manifest),
);
console.log(
  `Built ${count} social cards, ${bytes} bytes in ${((performance.now() - start) / 1000).toFixed(1)}s`,
);
