import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

import { prepareBundles, stageBundles } from "./ci-tsup-cache.ts";

test("CI installs replace stale bundles together and rebuild both if a split chunk is damaged", async () => {
  const cwd = process.cwd();
  const root = mkdtempSync(path.join(tmpdir(), "ci-tsup-"));
  const bundles = ["actions", "pinpoint"].map((dir) => ({
    dir,
    expectedOutputs: ["dist/index.mjs"],
  }));
  try {
    process.chdir(root);
    for (const { dir } of bundles) {
      mkdirSync(`${dir}/dist/chunks`, { recursive: true });
      writeFileSync(
        `${dir}/dist/index.mjs`,
        "export * from './chunks/shared.mjs'",
      );
      writeFileSync(`${dir}/dist/chunks/shared.mjs`, "export const value = 1");
    }
    stageBundles(bundles);
    writeFileSync("actions/dist/deleted.js", "stale");
    rmSync("pinpoint/dist", { recursive: true });
    assert.equal(prepareBundles(bundles, "restore"), true);
    assert.equal(existsSync("actions/dist/deleted.js"), false);
    const entry = pathToFileURL(path.join(root, "pinpoint/dist/index.mjs"));
    const restored = await import(entry.href);
    assert.equal(restored.value, 1);

    stageBundles(bundles);
    writeFileSync(
      ".tmp/ci-tsup/pinpoint/dist/chunks/shared.mjs",
      "export const value = 2",
    );
    assert.equal(prepareBundles(bundles, "restore"), false);
    for (const { dir } of bundles)
      assert.equal(existsSync(`${dir}/dist`), false);
  } finally {
    process.chdir(cwd);
    rmSync(root, { recursive: true, force: true });
  }
});
