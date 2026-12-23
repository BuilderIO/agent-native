import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { packageForPatch, sourcePackages } from "../desktop/sourcePackages.ts";

// The shared section of cmd/view.rs at FigCraft 7caa0f2. Both mods add
// check marks here. Use their shipped edits, without fetching the guest.
const original = `pub fn checked(s: &Session, id: &str) -> Option<bool> {
    match id {
        "view.autoHideNavBar" => return Some(s.prefs.nav_bar_auto_hide),
        "pref.liveDrag" => return Some(s.prefs.live_drag),
        _ => {}
    }
    let mut v = s.ds().ok()?.view.clone();
    if id == "view.pixelPreview" {
        return Some(v.pixel_preview);
    }
    TOGGLES.iter().find(|(k, ..)| *k == id).map(|(_, f, _)| *f(&mut v))
}

/// Pixel preview: toggles, or turns on at a resolution of 1x or 2x.
fn pixel_preview(s: &mut Session, p: &Value) -> Result<Value> {
    let scale = match p.get("scale") {
`;

function checkMark(mod, command) {
  const patch = readFileSync(
    `../../mods/figcraft/figcraft-${mod}/changes.patch`,
    "utf8",
  );
  const view = patch
    .split(/^diff --git /m)
    .find((file) => file.startsWith("a/crates/engine/src/cmd/view.rs "));
  const edit = view?.split(/^(?=@@ )/m).find((part) => part.includes(command));
  assert.ok(edit, `Missing check mark for ${command}`);
  return "--- a/view.rs\n+++ b/view.rs\n" + edit;
}

test("FigCraft text stress and color vision can be added and removed in either order", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "figcraft-menus-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const file = join(cwd, "view.rs");
  const apply = (input, ...flags) =>
    execFileSync("git", ["apply", "--no-index", ...flags, "-"], { cwd, input });
  const stress = checkMark("stress-test-text", "text.stressTest");
  const vision = checkMark("simulate-colorblindness", "view.visionNormal");

  for (const [first, second] of [
    [stress, vision],
    [vision, stress],
  ]) {
    writeFileSync(file, original);
    apply(first);
    const alone = readFileSync(file, "utf8");
    apply(second);
    const both = readFileSync(file, "utf8");
    assert.match(both, /text\.stressTest/);
    assert.match(both, /view\.visionNormal/);
    apply(second, "--reverse");
    assert.equal(readFileSync(file, "utf8"), alone);
    apply(first, "--reverse");
    assert.equal(readFileSync(file, "utf8"), original);
  }
});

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
