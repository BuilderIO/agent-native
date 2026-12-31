import assert from "node:assert/strict";
import {
  mkdir,
  mkdtemp,
  realpath,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { ANARLOG_NATIVE_MANIFEST as app } from "../desktop/AnarlogSupport.ts";

test("Anarlog verifies the managed build under its own signing identity", () => {
  assert.equal(app.bundleId, "com.builder.agentnative.anarlog");
  assert.equal(app.teamId, "W3PMF2T3MW");
  assert.equal(app.verifyGatekeeper, true);
  assert.deepEqual(app.urls, [
    `https://github.com/BuilderIO/agent-native-desktop/releases/download/stock-anarlog-${app.version}-${app.sha256.slice(0, 12)}/Anarlog.dmg`,
  ]);
});

async function fixture(t) {
  const root = await realpath(await mkdtemp(join(tmpdir(), "anarlog space-")));
  t.after(() => rm(root, { recursive: true, force: true }));
  const profile = join(root, "profile");
  await mkdir(join(root, app.bundleName));
  await app.syncProfile(profile, new Set(), { enabledMods: [] });
  return { root, profile };
}

test("Anarlog uses only its isolated library and offline launch environment", async (t) => {
  const { profile } = await fixture(t);
  const { env, args, sandboxProfile } = app.buildLaunch(profile, {
    HOME: "/unrelated",
    ANARLOG_NATIVE_RESOURCES: "/unrelated",
    ANARLOG_NATIVE_UPDATE_URL: "https://example.invalid",
    HTTP_PROXY: "http://127.0.0.1:9999",
    LLAMA_ARG_PORT: "9999",
  });
  assert.deepEqual(args, ["--profile", profile]);
  assert.equal(env.HOME, profile);
  assert.equal(env.CFFIXED_USER_HOME, profile);
  assert.equal(env.DO_NOT_TRACK, "1");
  for (const key of [
    "HTTP_PROXY",
    "LLAMA_ARG_PORT",
    "ANARLOG_NATIVE_RESOURCES",
    "ANARLOG_NATIVE_UPDATE_URL",
  ])
    assert.equal(env[key], undefined);
  assert.deepEqual(
    sandboxProfile.split("\n").filter((line) => line.includes("network")),
    [
      '(deny network-outbound (remote ip "*:*"))',
      '(deny network-inbound (local ip "*:*"))',
    ],
  );
  assert.deepEqual(
    sandboxProfile
      .split("\n")
      .filter(
        (line) =>
          line.startsWith("(allow user-preference") ||
          line.includes("eligibilityd"),
      ),
    [
      '(allow file-read-data (literal "/private/var/db/eligibilityd/eligibility.plist"))',
      '(allow user-preference-read (preference-domain "kcfpreferencesanyapplication"))',
    ],
  );
  assert.ok(sandboxProfile.includes("(deny user-preference*)"));
  assert.equal(app.systemAppNames.length, 0);
  assert.equal(app.verifyGatekeeper, true);
  assert.equal(app.normalizeVersion(app.version), app.version);
  assert.equal(app.normalizeVersion("2.0.22"), null);
  assert.equal(app.normalizeVersion("99.0.0"), null);
});

test("Anarlog refuses redirects and linked library sidecars on relaunch", async (t) => {
  const { root, profile } = await fixture(t);
  const outside = join(root, "outside");
  await writeFile(outside, "preserve");
  for (const path of [
    profile + ".storage.json",
    ...[
      "library.sqlite",
      "library.sqlite-wal",
      "library.sqlite-shm",
      "library.sqlite-journal",
      "vault",
    ].map((name) => join(profile, name)),
  ]) {
    await symlink(outside, path);
    assert.throws(() => app.buildLaunch(profile, {}), /Anarlog/);
    await rm(path);
  }
  assert.deepEqual(app.buildLaunch(profile, {}).args, ["--profile", profile]);
});

test("Anarlog search distinguishes the transcript and memo comparisons", async () => {
  const { createStoreSearch } = await import("../desktop/store/storeSearch.ts");
  const match = createStoreSearch(
    [
      { id: "anarlog", name: "Anarlog", text: "Audio" },
      {
        modFor: "anarlog",
        name: "Check summary details",
        text: "Review transcript",
      },
      { modFor: "anarlog", name: "Find missed notes", text: "Review memo" },
      { id: "meetily", name: "Meetily Community", text: "Audio" },
    ],
    (item) => item,
  );
  assert.equal(match("apple speech")[0]?.id, "anarlog");
  assert.equal(
    match("verify dates and amounts")[0]?.name,
    "Check summary details",
  );
  assert.equal(match("missing memo lines")[0]?.name, "Find missed notes");
  assert.equal(match("meeting transcription")[0]?.id, "meetily");
});
