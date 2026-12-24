import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";

// oracle-change: together.test.mjs now adds and removes every pair of mods, these two included.
import { packageForPatch, sourcePackages } from "../desktop/sourcePackages.ts";

test("Desktop finds every FigCraft mod by the patch it ships", () => {
  const mods = Object.entries(sourcePackages).filter(
    ([, mod]) => mod.manifest.app === "figcraft",
  );
  assert.ok(mods.some(([id]) => id === "figcraft-explode-layers"));
  for (const [id, mod] of mods) {
    const digest = createHash("sha256")
      .update(readFileSync(`../../mods/figcraft/${id}/changes.patch`))
      .digest("hex");
    assert.equal(mod.patchId, digest, id + " has an outdated patchId");
    assert.equal(packageForPatch("figcraft", digest)?.manifest.id, id);
  }
});
