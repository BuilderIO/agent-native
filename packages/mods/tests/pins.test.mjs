import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { test } from "node:test";

import { readModPackage } from "../desktop/modPackage.ts";

test("every source pin matches its package, including the README and artwork", () => {
  const root = resolve("../../mods");
  const pins = JSON.parse(readFileSync(join(root, "source-lock.json"), "utf8"));
  for (const [mod, digest] of Object.entries(pins))
    assert.equal(
      readModPackage(join(root, mod)).digest,
      digest,
      mod + " changed. Run node packages/mods/scripts/pinSourcePackages.ts",
    );
});

test("every base editor patch starts with diff --git so Desktop accepts it", () => {
  const root = resolve("../../mods");
  let checked = 0;
  for (const app of readdirSync(root, { withFileTypes: true })) {
    if (!app.isDirectory()) continue;
    const dir = join(root, app.name);
    for (const file of readdirSync(dir)) {
      if (!file.endsWith(".patch")) continue;
      const text = readFileSync(join(dir, file), "utf8");
      assert.match(
        text,
        /^diff --git a\/.+ b\/.+\n/,
        `${app.name}/${file} must start with "diff --git" (put notes in SOURCE.md)`,
      );
      checked++;
    }
  }
  assert.ok(checked > 0);
});
