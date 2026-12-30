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
import { buildAgentWebPages } from "../app/vite-sitemap-plugin";
import { imageCache } from "./image-cache";
import {
  cardRendererVersion,
  cardVersion,
  renderCard,
} from "./render-social-card";
import { socialCardPaths, socialCards } from "./social-cards";

const cache = imageCache(
  "cards",
  new URL(import.meta.url),
  cardRendererVersion,
);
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

const cards = Array.from(socialCards(publicDir));
for (const card of cards) {
  try {
    const sources = card.pictures;
    const maker = sources.find((src) =>
      makerWindows.has(src.replace(/\?.*$/, "")),
    );
    if (maker) throw new Error("Maker picture on a share card: " + maker);
    const pictures = sources.map(read);
    const icon = card.icon ? read(card.icon) : undefined;
    const hash = cardVersion(card, pictures, icon);
    const jpg = await cache.get(hash, () => renderCard(card, pictures, icon));
    const path = folder + card.key + ".jpg";
    const file = join(publicDir, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, jpg);
    manifest[card.path] = path + "?v=" + hash.slice(0, 16);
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
cache.finish();
console.log(
  `Built ${count} social cards, ${bytes} bytes in ${((performance.now() - start) / 1000).toFixed(1)}s`,
);
