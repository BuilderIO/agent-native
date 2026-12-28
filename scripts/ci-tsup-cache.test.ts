import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import { prepareBundles, stageBundles } from "./ci-tsup-cache.ts";

test("CI installs replace stale bundles together and rebuild both if a split chunk is damaged", () => {
  const cwd = process.cwd();
  const root = mkdtempSync(path.join(tmpdir(), "ci-tsup-"));
  const bundles = ["actions", "pinpoint"].map((dir) => ({
    dir,
    expectedOutputs: ["dist/index.js"],
  }));
  try {
    process.chdir(root);
    for (const { dir } of bundles) {
      mkdirSync(`${dir}/dist/chunks`, { recursive: true });
      writeFileSync(
        `${dir}/dist/index.js`,
        "export * from './chunks/shared.js'",
      );
      writeFileSync(`${dir}/dist/chunks/shared.js`, "export const value = 1");
    }
    stageBundles(bundles);
    writeFileSync("actions/dist/deleted.js", "stale");
    rmSync("pinpoint/dist", { recursive: true });
    assert.equal(prepareBundles(bundles, "restore"), true);
    assert.equal(existsSync("actions/dist/deleted.js"), false);
    assert.equal(
      readFileSync("pinpoint/dist/chunks/shared.js", "utf8"),
      "export const value = 1",
    );

    stageBundles(bundles);
    writeFileSync(
      ".tmp/ci-tsup/pinpoint/dist/chunks/shared.js",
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
