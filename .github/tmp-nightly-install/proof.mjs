import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const base = "5333c1dd678257d8b3d71cbd683e0923ad2d3d0d";
export const canvas = "vscode-canvas";
export const live = "vscode-live-component";
const patches = {
  [canvas]: "aebcdefdc82df5db44e7402f9f51a46afcf865e7949ea1877db6a2a525a08ad5",
  [live]: "2c0315ca70051c988d0764f5840121e233595f404f7af5540ed818666cde18aa",
};

// Both patches must be the merged ones. Check every object before the CLI can try a remote fallback.
export function bundled(dist) {
  const catalog = JSON.parse(readFileSync(join(dist, "catalog.json"), "utf8"));
  const app = catalog.apps.find((a) => a.id === "vscode");
  assert.equal(app.repo, "microsoft/vscode");
  assert.equal(app.base, base);
  for (const [id, patch] of Object.entries(patches)) {
    const row = catalog.mods.find((m) => m.id === id || m.source?.id === id);
    assert.equal(row.app, "vscode");
    assert.equal(row.source.id, id);
    assert.equal(row.source.base, base);
    assert.equal(row.source.patch, patch);
    for (const digest of [row.source.manifest, patch]) {
      assert.match(digest, /^[a-f0-9]{64}$/);
      const bytes = readFileSync(join(dist, "objects", digest));
      assert.equal(createHash("sha256").update(bytes).digest("hex"), digest);
    }
  }
}

export function stack(state, ids) {
  assert.equal(state.upstream, base);
  assert.deepEqual(
    state.mods.map((m) => [m.id, m.digest]),
    ids.map((id) => [id, patches[id]]),
  );
}

export function commands(state, ids) {
  assert.deepEqual(state, {
    canvas: ids.includes(canvas),
    live: ids.includes(live),
    trust: true,
  });
}
