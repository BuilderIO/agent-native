import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
