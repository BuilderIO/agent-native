import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

import { readModPackage } from "../desktop/modPackage.ts";
import { packageForPatch, sourcePackages } from "../desktop/sourcePackages.ts";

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

await test("Desktop finds Smooth brush by the patch it ships", () => {
  const root = resolve("../../mods");
  const digest = createHash("sha256")
    .update(
      readFileSync(
        join(root, "photocraft/photocraft-smooth-brush/changes.patch"),
      ),
    )
    .digest("hex");
  const mod = sourcePackages["photocraft-smooth-brush"];
  assert.ok(mod, "photocraft-smooth-brush is not registered");
  assert.equal(
    mod.patchId,
    digest,
    "photocraft-smooth-brush has an outdated patchId",
  );
  assert.equal(
    packageForPatch("photocraft", digest)?.manifest.id,
    "photocraft-smooth-brush",
  );
  assert.equal(packageForPatch("figcraft", digest), undefined);
  const folder = join(root, "photocraft/photocraft-smooth-brush");
  const previous = readFileSync(
    join(
      folder,
      "previous/93ffccfe304d4324114606ba76caa954d308a8e8d992e8b56a2bc2c4173059fb.patch",
    ),
    "utf8",
  );
  const previousDigest = createHash("sha256").update(previous).digest("hex");
  // Desktop refuses an in-place update that deletes a file added by v1.
  const patch = readFileSync(join(folder, "changes.patch"), "utf8");
  const touchedFiles = (diff) =>
    diff.split("\n").filter((line) => line.startsWith("+++ b/"));
  const current = new Set(touchedFiles(patch));
  for (const file of touchedFiles(previous)) assert.ok(current.has(file), file);
  assert.equal(
    previousDigest,
    "93ffccfe304d4324114606ba76caa954d308a8e8d992e8b56a2bc2c4173059fb",
  );
  assert.ok(
    mod.previousPatchIds.includes(previousDigest),
    "photocraft-smooth-brush must retain its v1 patchId for upgrade and removal",
  );
});

test("every earlier mod version that ships is registered for updates", () => {
  const root = resolve("../../mods");
  for (const [id, mod] of Object.entries(sourcePackages)) {
    const dir = join(root, mod.manifest.app, id, "previous");
    const shipped = existsSync(dir) ? readdirSync(dir) : [];
    assert.deepEqual(
      shipped.toSorted(),
      (mod.previousPatchIds ?? []).map((one) => one + ".patch").toSorted(),
      id,
    );
    for (const file of shipped)
      assert.equal(
        createHash("sha256")
          .update(readFileSync(join(dir, file)))
          .digest("hex") + ".patch",
        file,
      );
  }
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

test("mods/build.sh patch header guard fails on a patch with an introduction under /bin/bash", (t) => {
  const script = readFileSync(resolve("../../mods/build.sh"), "utf8");
  const match = script.match(
    /for patch in "\$mods\/\$app\/"\*\.patch; do[\s\S]*?done/,
  );
  assert.ok(match, "Expected patch header guard loop in mods/build.sh");

  const temp = mkdtempSync(join(tmpdir(), "mods-build-guard-"));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const appDir = join(temp, "demo");
  mkdirSync(appDir);

  const runGuard = () =>
    spawnSync(
      "/bin/bash",
      [
        "-c",
        `set -euo pipefail\nmods="$1"\napp=demo\n${match[0]}\necho PASSED_GUARD\n`,
        "_",
        temp,
      ],
      { encoding: "utf8" },
    );

  writeFileSync(
    join(appDir, "001-good.patch"),
    "diff --git a/a.rs b/a.rs\n--- a/a.rs\n+++ b/a.rs\n",
  );
  const ok = runGuard();
  assert.equal(ok.status, 0);
  assert.equal(ok.stdout.trim(), "PASSED_GUARD");

  writeFileSync(
    join(appDir, "002-intro.patch"),
    "Credit before diff\n\ndiff --git a/a.rs b/a.rs\n",
  );
  const bad = runGuard();
  assert.notEqual(bad.status, 0);
  assert.equal(bad.stdout.trim(), "");
});

test("FigCraft Actions includes the current package menu contributions", () => {
  const result = spawnSync(
    process.execPath,
    ["scripts/pinSourcePackages.ts", "--check-figcraft"],
    { encoding: "utf8" },
  );
  assert.equal(result.status, 0, result.stderr);
});

test("local and release editor assets require notices and matching translations", async (t) => {
  const { finishEditorAssets } = await import("../../../mods/editorAssets.ts");
  const root = mkdtempSync(join(tmpdir(), "editor-assets-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const out = join(root, "dist");
  const locale = join(root, "catalogs");
  const pin = "a".repeat(40);
  for (const dir of [".git", "locales/de"]) {
    mkdirSync(join(locale, dir), { recursive: true });
  }
  for (const dir of [root, locale]) {
    for (const name of ["ATTRIBUTION.md", "LICENSE-APACHE", "LICENSE-MIT"]) {
      writeFileSync(join(dir, name), name);
    }
  }
  writeFileSync(join(root, "NOTICE"), "credits");
  writeFileSync(join(root, "craft-i18n.rev"), pin);
  writeFileSync(join(locale, ".git/HEAD"), pin);
  const finish = () => finishEditorAssets("example", root, out, "", locale);
  await assert.rejects(finish(), /Missing editor translations/);
  writeFileSync(join(locale, "locales/de/example.tsv"), "open\tÖffnen\n");
  const source = "licenses/jpeg-encoder-0.6.1/SOURCE.json";
  mkdirSync(join(root, "licenses/jpeg-encoder-0.6.1"), { recursive: true });
  writeFileSync(join(root, source), '{"name":"jpeg-encoder"}');
  await finish();
  assert.equal(
    readFileSync(join(out, source), "utf8"),
    '{"name":"jpeg-encoder"}',
  );
  const script = join(root, "licenses/NOTICE.js");
  writeFileSync(script, "alert(1)");
  await assert.rejects(finish(), /Unexpected file in license notices/);
  rmSync(script);
  assert.equal(readFileSync(join(out, "NOTICE"), "utf8"), "credits");
  assert.equal(
    readFileSync(join(out, "i18n-notices/LICENSE-MIT"), "utf8"),
    "LICENSE-MIT",
  );
  writeFileSync(join(locale, ".git/HEAD"), "b".repeat(40));
  await assert.rejects(finish(), /Mismatched editor translations/);
  rmSync(join(root, "NOTICE"));
  await assert.rejects(finish(), /NOTICE/);
});
