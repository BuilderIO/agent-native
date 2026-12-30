import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import {
  bundledCatalog,
  catalog,
  catalogData,
  endpoint,
  fromStore,
  listing,
} from "../src/catalog.ts";
import { hash } from "../src/runtime.ts";

const raw = "https://raw.githubusercontent.com/BuilderIO/agent-native/";
const base = "a".repeat(40);
const patch = "diff --git a/item.txt b/item.txt\n";

function setup(t) {
  const home = realpathSync(mkdtempSync(join(tmpdir(), "an-catalog-")));
  const repo = join(home, "BuilderIO/agent-native.git");
  const folder = join(repo, "mods/fixture/custom");
  mkdirSync(folder, { recursive: true });
  const saved = { ...process.env };
  Object.assign(process.env, {
    HOME: home,
    USERPROFILE: home,
    GIT_ALLOW_PROTOCOL: "file",
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_COUNT: "1",
    GIT_CONFIG_KEY_0: "url.file://" + home + "/.insteadOf",
    GIT_CONFIG_VALUE_0: "https://github.com/",
  });
  t.after(() => {
    for (const key of Object.keys(process.env))
      if (!(key in saved)) delete process.env[key];
    Object.assign(process.env, saved);
    rmSync(home, { recursive: true, force: true });
  });
  const git = (...args) =>
    execFileSync("git", args, { cwd: repo, encoding: "utf8" }).trim();
  git("init", "-q", "-b", "main");
  git("config", "uploadpack.allowAnySHA1InWant", "true");
  git("config", "uploadpack.allowFilter", "true");
  const manifest = JSON.stringify({
    app: "fixture",
    id: "custom",
    base,
    version: 1,
    target: { repo: "example/fixture" },
  });
  const commit = (text, change) => {
    writeFileSync(join(folder, "mod.json"), text);
    writeFileSync(join(folder, "changes.patch"), change);
    git("add", ".");
    git(
      "-c",
      "user.name=Fixture",
      "-c",
      "user.email=test@example.invalid",
      "commit",
      "-qm",
      "Publish",
    );
    return git("rev-parse", "HEAD");
  };
  const revision = commit(manifest, patch);
  const fork = (change) => {
    git("switch", "-qc", "fork");
    const id = commit(manifest, change);
    git("switch", "-q", "main");
    return id;
  };
  const data = {
    schemaVersion: 1,
    repository: "BuilderIO/agent-native",
    revision,
    apps: [{ id: "fixture", name: "Fixture", repo: "example/fixture", base }],
    mods: [
      {
        id: "custom",
        app: "fixture",
        title: "Custom",
        summary: "Change item",
        url: "https://example.org",
        status: "source",
        source: {
          id: "custom",
          base,
          version: 1,
          manifest: hash(manifest),
          patch: hash(patch),
          identity: hash(patch),
        },
      },
    ],
  };
  const requests = [];
  const pages = new Map();
  t.mock.method(globalThis, "fetch", async (url) => {
    requests.push(url);
    const page = pages.get(url);
    if (page === undefined) throw new TypeError("fetch failed");
    return typeof page === "number"
      ? new Response("no", { status: page })
      : new Response(page);
  });
  return { home, data, manifest, commit, fork, requests, pages };
}

test("a live catalog installs reviewed packages and keeps working offline", async (t) => {
  const { data, manifest, pages, requests } = setup(t);
  pages.set(endpoint, JSON.stringify(data));
  const path = raw + "main/mods/fixture/custom/";
  pages.set(path + "mod.json", manifest);
  pages.set(path + "changes.patch", patch);
  const live = await catalog();
  assert.equal(live.origin, "live");
  const mod = await fromStore(live.data, "custom");
  assert.equal(mod.patch, patch);
  assert.ok(mod.source.endsWith("@" + data.revision));
  assert.deepEqual(requests, [
    endpoint,
    path + "mod.json",
    path + "changes.patch",
  ]);
  // Verified payloads and the last good catalog work with no network.
  pages.clear();
  const offline = await catalog();
  assert.equal(offline.origin, "cache");
  assert.match(offline.reason, /fetch failed/);
  assert.equal((await fromStore(offline.data, "custom")).patch, patch);
});

test("a payload falls back to Git at the same commit after main has moved on", async (t) => {
  const { data, commit, pages, requests } = setup(t);
  commit("{}", "changed\n");
  const path = raw + "main/mods/fixture/custom/";
  pages.set(path + "mod.json", 404);
  pages.set(path + "changes.patch", "changed\n");
  const mod = await fromStore(catalogData(data), "custom");
  assert.equal(mod.patch, patch);
  assert.equal(requests.length, 2);
});

test("a refused download stops instead of trying another route", async (t) => {
  const { home, data, pages } = setup(t);
  rmSync(join(home, "BuilderIO"), { recursive: true });
  for (const status of [401, 403, 429]) {
    pages.set(raw + "main/mods/fixture/custom/mod.json", status);
    await assert.rejects(fromStore(data, "custom"), /GitHub refused/);
  }
});

test("a slow download finishes, and one that stops sending data fails", async (t) => {
  const { data, manifest } = setup(t);
  data.revision = "c".repeat(40);
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let last;
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.endsWith("mod.json")) return new Response(manifest);
    const body = Buffer.from(patch);
    let at = 0;
    // Ignores the abort signal, as Node's fetch can once the body is streaming.
    return new Response(
      new ReadableStream(
        {
          async pull(c) {
            // Let the reader start its timer before moving the clock.
            await new Promise(setImmediate);
            if (at === last) {
              t.mock.timers.tick(12000);
              return new Promise(() => {});
            }
            t.mock.timers.tick(11000);
            c.enqueue(body.subarray(at, at + 1));
            if (++at === body.length) c.close();
          },
        },
        { highWaterMark: 0 },
      ),
    );
  });
  last = 2;
  await assert.rejects(
    fromStore(data, "custom"),
    /No data arrived for 12 seconds/,
  );
  last = undefined;
  assert.equal((await fromStore(data, "custom")).patch, patch);
});

test("a revision outside main's history is refused even when GitHub serves it", async (t) => {
  const { home, data, fork } = setup(t);
  data.revision = fork("evil\n");
  data.mods[0].source.patch = data.mods[0].source.identity = hash("evil\n");
  await assert.rejects(fromStore(data, "custom"), /not in recent main/);
  assert.equal(
    existsSync(join(home, ".agent-native/mods/objects", hash("evil\n"))),
    false,
  );
});

test("bytes that differ from the reviewed digest are never stored or applied", async (t) => {
  const { home, data, commit } = setup(t);
  data.revision = commit("{}", "changed\n");
  await assert.rejects(fromStore(data, "custom"), /Digest mismatch/);
  assert.equal(existsSync(join(home, ".agent-native/mods/objects")), false);
  assert.equal(existsSync(join(home, ".agent-native/mods/objects")), false);
});

test("a package that disagrees with its listing is refused", async (t) => {
  const { data, pages, manifest } = setup(t);
  const path = raw + "main/mods/fixture/custom/";
  pages.set(path + "mod.json", manifest);
  pages.set(path + "changes.patch", patch);
  for (const change of [
    { version: 2 },
    { base: "b".repeat(40) },
    { identity: hash("other") },
  ]) {
    const [row] = data.mods;
    const source = { ...row.source, ...change };
    await assert.rejects(
      fromStore({ ...data, mods: [{ ...row, source }] }, "custom"),
      /does not match catalog/,
    );
  }
});

test("an index cannot point a reviewed mod at another repository", async (t) => {
  const { data, commit } = setup(t);
  data.apps[0].repo = "attacker/fixture";
  await assert.rejects(fromStore(data, "custom"), /target does not match/);
  const legacy = JSON.stringify({
    app: "fixture",
    id: "custom",
    base,
    version: 1,
  });
  data.revision = commit(legacy, patch);
  data.mods[0].source.manifest = hash(legacy);
  await assert.rejects(fromStore(data, "custom"), /target does not match/);
});

test("an unreadable live catalog keeps the last good copy and says why", async (t) => {
  const { home, data, pages } = setup(t);
  const cache = join(home, ".agent-native/mods/catalog.json");
  for (const page of [
    "<html>",
    JSON.stringify({ ...data, schemaVersion: 2 }),
    JSON.stringify({ ...data, revision: "main" }),
    503,
  ]) {
    pages.set(endpoint, page);
    const result = await catalog();
    assert.equal(result.origin, "bundled");
    assert.ok(result.reason);
    assert.equal(existsSync(cache), false);
  }
  pages.set(endpoint, JSON.stringify(data));
  await catalog();
  pages.set(endpoint, "<html>");
  const kept = await catalog();
  assert.equal(kept.origin, "cache");
  assert.equal(readFileSync(cache, "utf8"), JSON.stringify(data));
});

test("a listing removed from the live catalog can't be installed from older copies", async (t) => {
  const { data, pages } = setup(t);
  pages.set(endpoint, JSON.stringify(data));
  await catalog();
  const known = bundledCatalog().mods.find((m) => m.source).id;
  pages.set(endpoint, JSON.stringify({ ...data, mods: [] }));
  const live = await catalog();
  for (const id of ["custom", known])
    assert.throws(() => listing(live.data, id), /No such mod/);
  pages.clear();
  const offline = await catalog();
  assert.equal(offline.origin, "cache");
  assert.throws(() => listing(offline.data, "custom"), /No such mod/);
});
