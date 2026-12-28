import {
  globSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { availableParallelism } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

import {
  copyWidths,
  pictureCopy,
} from "../app/components/store-site/store-picture-copies";
import { digest, imageCache } from "./image-cache";

const cache = imageCache("pictures", new URL(import.meta.url));
const publicDir = fileURLToPath(new URL("../public/", import.meta.url));
// Do not republish copies of pictures that have since been removed.
rmSync(join(publicDir, "store-preview/small"), {
  recursive: true,
  force: true,
});

const start = performance.now();
const queue = globSync("store-preview/**/*.{webp,png}", { cwd: publicDir })
  .map((file) => "/" + file.replaceAll("\\", "/"))
  .filter((src) => pictureCopy(src, 240));
const count = queue.length;
let bytes = 0;

async function work() {
  for (let src = queue.pop(); src; src = queue.pop()) {
    const input = readFileSync(join(publicDir, src));
    const source = digest(input);
    for (const width of copyWidths) {
      const copy = pictureCopy(src, width);
      if (!copy) throw new Error("No place for a copy of " + src);
      const file = join(publicDir, copy);
      const image = await cache.get(source + ":" + width, () =>
        sharp(input)
          .resize({ width, withoutEnlargement: true })
          .webp({ quality: 80 })
          .toBuffer(),
      );
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, image);
      bytes += image.length;
    }
  }
}
await Promise.all(Array.from({ length: availableParallelism() }, work));
cache.finish();
console.log(
  `Built smaller copies of ${count} pictures, ${bytes} bytes in ${((performance.now() - start) / 1000).toFixed(1)}s`,
);
