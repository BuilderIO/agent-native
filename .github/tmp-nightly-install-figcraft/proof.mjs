import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const base = "7caa0f2a188a0ce83e7d50562dfff50d81705d20";
export const mod = "figcraft-explode-layers";
const patch =
  "28a9fc02977987de620f05797a257a0f22a578ea7870aee786e914304e35e27b";
// The command reads the live list, which moved to this patch in #11752 after 0.2.3 was packed.
const livePatch =
  "b3ab3d1f67b85da63e7c78400423de361c9b6c6c9e89d55d7f68e9e443b89195";
const manifest =
  "7886fa84269c9bc9e3e99227925cf2e1278f5b83239b1bd8c685bc180f8f956c";

// Check the published bytes before rustup, Git or a mod command can start.
export function bundled(dist) {
  const catalog = JSON.parse(readFileSync(join(dist, "catalog.json"), "utf8"));
  const app = catalog.apps.find((a) => a.id === "figcraft");
  assert.equal(app.repo, "storytold/figcraft");
  assert.equal(app.base, base);
  const row = catalog.mods.find((m) => m.id === mod || m.source?.id === mod);
  assert.equal(row.app, app.id);
  assert.equal(row.source.id, mod);
  assert.equal(row.source.base, base);
  assert.equal(row.source.patch, patch);
  assert.equal(row.source.manifest, manifest);
  for (const digest of [manifest, patch]) {
    const bytes = readFileSync(join(dist, "objects", digest));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), digest);
  }
}

export function stack(state, modded) {
  assert.equal(state.upstream, base);
  assert.deepEqual(
    state.mods.map((m) => [m.id, m.digest]),
    modded ? [[mod, livePatch]] : [],
  );
}
export const binaryHasCommand = (binary) =>
  binary.includes(Buffer.from("view.explodeLayers"));
