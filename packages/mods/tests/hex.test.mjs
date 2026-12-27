import assert from "node:assert/strict";
import { mkdtemp, rm, stat, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { HEX_NATIVE_MANIFEST as hex } from "../desktop/HexSupport.ts";

test("Hex launches the managed dictation app with its own settings and control socket", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "hex-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const profile = join(root, "profile");
  const state = { enabledMods: [] };
  await hex.syncProfile(profile, new Set(), state);
  const { args, env } = hex.buildLaunch(profile, {
    HOME: root,
    HEX_APPLICATION_SUPPORT_DIR: root,
    HEX_DISABLE_UPDATES: "0",
    PATH: root,
  });

  assert.equal(hex.bundleId, "anomaly.hex");
  assert.deepEqual(hex.systemAppNames, []);
  assert.equal(hex.normalizeVersion(hex.version), hex.version);
  assert.equal(hex.normalizeVersion(hex.version + "-other"), null);
  assert.deepEqual(args, ["app"]);
  assert.equal(env.HOME, profile);
  assert.equal(env.CFFIXED_USER_HOME, profile);
  assert.equal(env.HEX_APPLICATION_SUPPORT_DIR, join(profile, "support"));
  assert.equal(env.HEX_DISABLE_UPDATES, "1");
  assert.equal(env.PATH.includes(root), false);
  assert.ok((await stat(join(profile, ".config", "hex"))).isDirectory());

  await rm(join(profile, "support"), { recursive: true });
  await symlink(root, join(profile, "support"), "dir");
  await assert.rejects(hex.syncProfile(profile, new Set(), state));
});
