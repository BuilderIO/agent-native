import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { expect, it } from "vitest";

import { mods, modVideo } from "./store-mods-data";

it("finds the file behind every Store clip", () => {
  const missing = mods.flatMap((mod) => {
    const src = modVideo(mod)?.src;
    if (!src) return [];
    const file = resolve(
      import.meta.dirname,
      "../../../public" + src.split("?")[0],
    );
    return existsSync(file) ? [] : [src];
  });
  expect(missing).toEqual([]);
});
