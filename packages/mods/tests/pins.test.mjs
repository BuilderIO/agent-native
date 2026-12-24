import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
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
