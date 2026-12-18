import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  mkdtempSync,
  rmSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  existsSync,
  realpathSync,
  statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

import { shortcut } from "../src/apps.ts";
import { catalogData, listing } from "../src/catalog.ts";
import { paths, remoteLocation } from "../src/packages.ts";
import { withLease, rootOf } from "../src/runtime.ts";
import { job } from "../src/updates.ts";
const cli = resolve("src/cli.ts");
const git = (cwd, ...args) =>
  execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
function setup(t) {
  const home = realpathSync(mkdtempSync(join(tmpdir(), "an-mods-")));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const repo = join(home, "fixture");
  mkdirSync(repo);
  git(repo, "init", "-q", "-b", "main");
  const file = join(repo, "item.txt");
  writeFileSync(file, "original\n");
  writeFileSync(join(repo, "README.md"), "baseline\n");
  git(repo, "add", ".");
  git(
    repo,
    "-c",
    "user.email=test@example.invalid",
    "-c",
    "user.name=Fixture",
    "commit",
    "-qm",
    "Base",
  );
  const base = git(repo, "rev-parse", "HEAD");
  const env = {
    ...process.env,
    HOME: home,
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_COUNT: "1",
    GIT_CONFIG_KEY_0: "url.file://" + home + "/.insteadOf",
    GIT_CONFIG_VALUE_0: "https://github.com/example/",
    GIT_AUTHOR_NAME: "Fixture",
    GIT_AUTHOR_EMAIL: "test@example.invalid",
    GIT_COMMITTER_NAME: "Fixture",
    GIT_COMMITTER_EMAIL: "test@example.invalid",
  };
  git(home, "clone", "-q", "--bare", repo, "fixture.git");
  function call(args, code = 0, cwd = home) {
    const r = spawnSync(process.execPath, [cli, ...args, "--json"], {
      cwd,
      env,
      encoding: "utf8",
    });
    assert.equal(
      r.status,
      code,
      JSON.stringify([args, r.stderr, r.stdout.slice(0, 800)]),
    );
    const result = JSON.parse(r.stdout);
    assert.equal(result.protocolVersion, 1);
    return result;
  }
  function mod(id) {
    const dir = join(home, id);
    mkdirSync(dir);
    const man = {
      schemaVersion: 2,
      id,
      app: "fixture",
      version: 1,
      title: id,
      description: id,
      summary: id,
      author: "Fixture",
      base,
      kind: "source",
      defaultOn: false,
      target: { repo: "example/fixture", subdir: "." },
      metadata: {
        intent: "Include " + id,
        checks: [{ file: "item.txt", includes: id }],
      },
    };
    writeFileSync(join(dir, "mod.json"), JSON.stringify(man));
    writeFileSync(join(dir, "README.md"), id);
    writeFileSync(file, id + "\n");
    writeFileSync(
      join(dir, "changes.patch"),
      execFileSync("git", ["diff", "--full-index"], { cwd: repo }),
    );
    writeFileSync(file, "original\n");
    return dir;
  }
  return { home, call, base, repo, mod, env };
}
test("clone, plan, apply, edit a real conflict, verify, remove and roll back without touching the original index", (t) => {
  const { home, call, mod, base } = setup(t);
  const { root } = call([
    "install",
    "example/fixture@" + base,
    "--dir",
    join(home, "my apps"),
  ]);
  const run = (args, code) => call(args, code, root);
  const first = mod("first"),
    second = mod("second");
  const original = join(root, "item.txt");
  writeFileSync(original, "staged\n");
  git(root, "add", "item.txt");
  writeFileSync(original, "personal\n");
  const staged = git(root, "write-tree");
  const plan = run(["add", first, "--plan"]);
  assert.equal(plan.state, "planned");
  assert.equal(run(["list"]).published, false);
  const one = run(["add", first]);
  assert.equal(git(root, "show", one.branch + ":item.txt"), "first");
  const clash = run(["add", second], 4);
  assert.match(clash.brief, /^```text\n[\s\S]+\n```$/);
  assert.equal(run(["status"]).commit, one.commit);
  const resolveOp = ["resolve", clash.operation];
  const file = join(clash.candidate, "item.txt");
  writeFileSync(file, "first and second\n");
  writeFileSync(join(clash.candidate, "extra"), "unsafe");
  run([...resolveOp, "--verify"], 2);
  rmSync(join(clash.candidate, "extra"));
  run([...resolveOp, "--verify"]);
  writeFileSync(file, "first and second changed\n");
  run([...resolveOp, "--commit"], 3);
  run([...resolveOp, "--verify"]);
  const two = run([...resolveOp, "--commit"]);
  assert.equal(two.mods[1].adapted, true);
  assert.equal(run([...resolveOp, "--commit"]).commit, two.commit);
  assert.equal(run(["remove", "second"]).payload, one.payload);
  assert.equal(run(["rollback"]).payload, two.payload);
  assert.equal(git(root, "rev-parse", "HEAD"), base);
  assert.equal(git(root, "write-tree"), staged);
  assert.equal(readFileSync(original, "utf8"), "personal\n");
  assert.equal(
    git(root, "show", one.branch + ":item.txt"),
    "first and second changed",
  );
});
test("a linked checkout cannot take the live writer's lease", (t) => {
  const { home, repo, call, mod } = setup(t);
  const linked = join(home, "linked");
  git(repo, "worktree", "add", "-q", "--detach", linked);
  const dir = mod("first");
  withLease(rootOf(repo).common, () => {
    assert.equal(call(["add", dir], 3, linked).state, "busy_or_stale");
  });
  assert.equal(call(["status"], 0, linked).published, false);
});
test("the macOS launcher quotes paths and removes only its own bundle", (t) => {
  const { home } = setup(t);
  const app = {
    root: join(home, "O'Brien & apps"),
    name: "Draw & Paint",
    id: "paint",
    launch: ["npm", "run", "start"],
  };
  const folder = join(home, "Applications");
  const bundle = shortcut(app, "add", folder);
  const plist = join(bundle, "Contents/Info.plist");
  assert.match(readFileSync(plist, "utf8"), /Draw &amp; Paint Custom/);
  if (process.platform === "darwin") execFileSync("plutil", ["-lint", plist]);
  const script = join(bundle, "Contents/MacOS/launch");
  assert.ok(statSync(script).mode & 0o100);
  execFileSync("sh", ["-n", script]);
  assert.throws(() => shortcut({ ...app, root: home }, "remove", folder));
  shortcut(app, "remove", folder);
  assert.equal(existsSync(bundle), false);
});
test("the public catalog distinguishes aliases, source mods and Desktop listings", () => {
  const data = catalogData(
    JSON.parse(readFileSync("../docs/public/mods/index.json", "utf8")),
  );
  assert.equal(data.mods.length, 147);
  const source = data.mods.filter((m) => m.source);
  assert.equal(source.length, 64);
  assert.equal(source.filter((m) => m.id !== m.source.id).length, 7);
  assert.equal(
    listing(data, "excalidraw-code"),
    listing(data, "excalidraw-code-window"),
  );
  assert.equal(data.mods.find((m) => m.app === "ghostty").status, "desktop");
  assert.throws(() =>
    catalogData({ ...data, mods: [...data.mods, data.mods[0]] }),
  );
});
test("the singular alias and VS Code search lead to the published listing", (t) => {
  const { call } = setup(t);
  assert.match(call(["--help"]).help, /^npx an-mod /);
  const file = resolve("../docs/public/mods/index.json");
  for (const alias of ["vscode", "VS Code", "Code OSS", "Visual Studio Code"]) {
    const result = call([
      "find",
      "Route comments",
      "--repo",
      alias,
      "--catalog",
      file,
    ]);
    assert.deepEqual(
      result.mods.map((m) => m.id),
      ["code-server-route-comments"],
    );
    assert.equal(
      result.mods[0].url,
      "https://www.agent-native.com/apps/?tab=mods&mod=code-server-route-comments",
    );
  }
});
test("schedules pin the worker and never invoke npx", () => {
  const task = job("/bin/node", "/a b/worker.js", true);
  assert.match(task.plist, /Weekday/);
  assert.match(task.timer, /Mon /);
  assert.match(task.service, /Type=oneshot/);
  assert.ok(task.windows.includes("WEEKLY"));
  assert.doesNotMatch(JSON.stringify(task), /npx/);
});
test("unsafe patch formats fail closed", () => {
  for (const name of [
    ".git/config",
    "../bad",
    ".agent-native/mods.lock.json",
    ".github/workflows/run.yml",
    ".env",
  ])
    assert.throws(() =>
      paths(
        "diff --git a/" +
          name +
          " b/" +
          name +
          "\n--- a/" +
          name +
          "\n+++ b/" +
          name +
          "\n@@ -1 +1 @@\n-a\n+b\n",
      ),
    );
});
test("publication dry run and immutable Git reference round trip", (t) => {
  const { call, mod } = setup(t);
  const folder = mod("feature"),
    args = ["publish", folder, "--to", "example/fixture/mods/feature"];
  const dry = call([...args, "--dry-run"]);
  assert.equal(dry.files.length, 3);
  const published = call(args);
  assert.equal(dry.digest, published.digest);
  const { root } = call(["install", "example/fixture"]);
  const result = call(["add", published.ref], 0, root);
  assert.equal(result.mods[0].source, published.ref);
  writeFileSync(join(folder, "secret.txt"), "private");
  call(args, 2);
});

test("a multi-add publishes nothing on conflict and refuses stale or checked-out results", (t) => {
  const { home, call, mod } = setup(t);
  const { root } = call(["install", "example/fixture"]);
  const first = mod("alpha"),
    second = mod("beta");
  const op = call(["add", first, second], 4, root);
  assert.equal(call(["list"], 0, root).published, false);
  writeFileSync(join(op.candidate, "item.txt"), "alpha and beta\n");
  call(["resolve", op.operation, "--verify"], 0, root);
  const published = call(["add", first], 0, root);
  call(["resolve", op.operation, "--commit"], 3, root);
  git(
    root,
    "worktree",
    "add",
    "-q",
    join(home, "checked-out"),
    published.branch,
  );
  call(["rollback"], 3, root);
  assert.equal(call(["status"], 0, root).commit, published.commit);
});

test("authoring captures the selected diff and excludes private state", (t) => {
  const { call } = setup(t);
  const { root } = call(["install", "example/fixture"]);
  writeFileSync(join(root, "item.txt"), "updated\n");
  const { patch } = call(["diff"], 0, root);
  const { dir } = call(["init", "sample"], 0, root);
  assert.equal(readFileSync(join(dir, "changes.patch"), "utf8"), patch);
  const file = join(dir, "mod.json");
  const manifest = JSON.parse(readFileSync(file, "utf8"));
  Object.assign(manifest, {
    summary: "Sample",
    author: "Fixture",
    description: "Sample edit",
  });
  manifest.metadata.intent = "Update item";
  writeFileSync(file, JSON.stringify(manifest));
  assert.equal(call(["validate", dir]).manifest.id, "sample");
  writeFileSync(
    join(dir, "changes.patch"),
    patch.replace(/@@ .+ @@/, "@@ -1,100 +1,200 @@"),
  );
  call(["validate", dir], 2);
});

test("an explicit offline catalog finds aliases, rejects host-only listings and handles manual checks", (t) => {
  const { call } = setup(t);
  const args = ["--catalog", resolve("../docs/public/mods/index.json")];
  assert.equal(
    call(["info", "excalidraw-code", ...args]).mod.id,
    "excalidraw-code-window",
  );
  assert.equal(
    call(["find", "code window", "--repo", "excalidraw", ...args]).mods.length,
    1,
  );
  const { root } = call(["install", "example/fixture"]);
  call(["add", "mail-priority-inbox", ...args], 2, root);
  assert.equal(call(["updates", "status"]).enabled, false);
  assert.equal(
    call(["update", "--check", ...args]).reports[0].upstream,
    "unverified",
  );
  assert.equal(
    call(["update", "--check", "--scheduled", ...args]).state,
    "skipped",
  );
});

test("GitHub URLs, shorthand and raw links resolve to a repository, ref and folder", () => {
  const url = "https://github.com/o/r.git";
  assert.deepEqual(
    [
      "https://github.com/o/r",
      "https://github.com/o/r/",
      "https://github.com/o/r.git",
      "https://www.github.com/o/r?tab=readme#top",
      "github:o/r",
    ]
      .map((input) => remoteLocation(input))
      .map(({ repo, url, path, ref, tail }) => [repo, url, path, ref, tail]),
    Array(5).fill(["o/r", url, "", undefined, undefined]),
  );
  const split = (input) => remoteLocation(input).tail;
  assert.deepEqual(split("https://github.com/o/r/tree/main/a/b"), [
    "main",
    "a",
    "b",
  ]);
  assert.deepEqual(split("https://github.com/o/r/blob/main/a/mod.json"), [
    "main",
    "a",
  ]);
  assert.deepEqual(split("https://github.com/o/r/blob/v1/a/changes.patch"), [
    "v1",
    "a",
  ]);
  assert.deepEqual(split("https://github.com/o/r/blob/main/mod.json"), [
    "main",
  ]);
  assert.deepEqual(
    split("https://raw.githubusercontent.com/o/r/main/a/mod.json"),
    ["main", "a"],
  );
  assert.deepEqual(
    split("https://raw.githubusercontent.com/o/r/refs/heads/dev/a/mod.json"),
    ["dev", "a"],
  );
  assert.deepEqual(split("https://github.com/o/r/tree/feature%20x/a"), [
    "feature x",
    "a",
  ]);
  assert.deepEqual(split("https://github.com/o/r/tree/main/a/%2e%2e/b"), [
    "main",
    "b",
  ]);
  const shorthand = remoteLocation("github:o/r/mods/a@v2");
  assert.deepEqual([shorthand.path, shorthand.ref], ["mods/a", "v2"]);
  for (const bad of [
    "https://example.com/o/r",
    "http://github.com/o/r",
    "https://token@github.com/o/r",
    "https://github.com/o",
    "https://github.com/o/r/issues/1",
    "https://github.com/o/r/tree",
    "https://github.com/o/r/tree/main/a%2Fb",
    "github:o/r/../x",
    "github:o/r/.git/x",
    "github:o/r@../x",
  ])
    assert.throws(() => remoteLocation(bad), undefined, bad);
});

test("any GitHub URL form installs a published mod and rolls it back", (t) => {
  const { call, mod, base, env } = setup(t);
  const published = call([
    "publish",
    mod("feature"),
    "--to",
    "example/fixture/mods/feature",
  ]);
  const branch = published.branch.replace("refs/heads/", "");
  const commit = published.ref.split("@")[1];
  const root = "https://github.com/example/fixture";
  const pkg = root + "/tree/" + branch + "/mods/feature";
  assert.equal(published.url, root + "/tree/" + commit + "/mods/feature");
  assert.equal(published.install, "npx an-mod add " + published.url);
  const forms = [
    pkg,
    published.url,
    root + "/tree/" + commit + "/mods/feature",
    root + "/blob/" + branch + "/mods/feature/mod.json",
    root + "/blob/" + commit + "/mods/feature/changes.patch",
    "https://raw.githubusercontent.com/example/fixture/" +
      branch +
      "/mods/feature/mod.json",
    "github:example/fixture/mods/feature@" + commit,
  ];
  for (const form of forms) {
    const info = call(["info", form]).mod;
    assert.equal(info.id, "feature");
    assert.equal(info.source, "example/fixture/mods/feature@" + commit);
    assert.equal(info.url, root + "/tree/" + commit + "/mods/feature");
    assert.deepEqual(info.files, [{ file: "item.txt", added: 1, removed: 1 }]);
  }
  const { root: target } = call(["install", "example/fixture@" + base]);
  const before = git(target, "status", "--short");
  const plan = call(["add", pkg, "--plan"], 0, target);
  assert.equal(plan.steps[0].source, "example/fixture/mods/feature@" + commit);
  assert.equal(git(target, "status", "--short"), before);
  const applied = call(["add", forms[3]], 0, target);
  assert.equal(
    applied.mods[0].source,
    "example/fixture/mods/feature@" + commit,
  );
  assert.equal(git(target, "show", applied.branch + ":item.txt"), "feature");
  call(["remove", "feature"], 0, target);
  const text = spawnSync(
    process.execPath,
    [cli, "add", "github:example/fixture/mods/feature@" + commit],
    { cwd: target, env, encoding: "utf8" },
  );
  assert.equal(text.status, 0, text.stderr);
  assert.match(
    text.stderr,
    /Applying feature \(feature v1\) by Fixture\n  from https:\/\/github\.com\/example\/fixture\/tree\/\w+\/mods\/feature\n  1 file\(s\), \+1 -1: item\.txt/,
  );
  call(["rollback"], 0, target);
  assert.equal(git(target, "show", applied.branch + ":item.txt"), "original");
});

test("GitHub URLs report missing mods, private or absent repositories and bad refs", (t) => {
  const { home, call, mod } = setup(t);
  const published = call([
    "publish",
    mod("feature"),
    "--to",
    "example/fixture/mods/feature",
  ]);
  const branch = published.branch.replace("refs/heads/", "");
  const fail = (ref, pattern, code = 2) => {
    const r = call(["info", ref], code);
    assert.match(r.error, pattern, ref);
  };
  fail(
    "https://github.com/example/missing",
    /Cannot read github\.com\/example\/missing/,
    1,
  );
  fail(
    "https://github.com/example/fixture/tree/" + branch + "/mods/absent",
    /Missing mod\.json in example\/fixture\/mods\/absent@/,
  );
  fail(
    "https://github.com/example/fixture/tree/" + branch,
    /Missing mod\.json in example\/fixture@/,
  );
  fail(
    "https://github.com/example/fixture/tree/nope/mods/feature",
    /No branch or tag named nope/,
  );
  fail(
    "github:example/fixture/mods/feature@nope",
    /No such branch, tag or commit/,
    2,
  );
  fail(
    "https://github.com/example/fixture/tree/main/.git/config",
    /Unsafe path/,
  );
  fail("https://example.com/example/fixture", /Expected an https/);
  const dir = join(home, "badmod-src");
  mkdirSync(dir);
  git(dir, "init", "-q", "-b", "main");
  for (const [name, text] of [
    ["mod.json", "{}"],
    ["README.md", "x"],
    ["changes.patch", "not a patch\n"],
  ])
    writeFileSync(join(dir, name), text);
  git(dir, "add", ".");
  git(
    dir,
    "-c",
    "user.email=t@example.invalid",
    "-c",
    "user.name=T",
    "commit",
    "-qm",
    "bad",
  );
  git(home, "clone", "-q", "--bare", dir, "badmod.git");
  const r = call(["info", "https://github.com/example/badmod"], 2);
  assert.match(
    r.error,
    /Invalid source package|Ordinary Git diff|Expected an ordinary Git diff/,
  );
});

test("a repository root can hold the mod and a tree URL can name the root", (t) => {
  const { home, call, mod, base } = setup(t);
  const src = mod("rooted");
  const dir = join(home, "rootmod");
  mkdirSync(dir);
  git(dir, "init", "-q", "-b", "main");
  for (const name of ["mod.json", "README.md", "changes.patch"])
    writeFileSync(join(dir, name), readFileSync(join(src, name)));
  git(dir, "add", ".");
  git(
    dir,
    "-c",
    "user.email=t@example.invalid",
    "-c",
    "user.name=T",
    "commit",
    "-qm",
    "mod",
  );
  git(home, "clone", "-q", "--bare", dir, "rootmod.git");
  const commit = git(dir, "rev-parse", "HEAD");
  for (const ref of [
    "https://github.com/example/rootmod",
    "https://github.com/example/rootmod/tree/main",
    "https://github.com/example/rootmod/blob/main/mod.json",
    "github:example/rootmod",
  ]) {
    const info = call(["info", ref]).mod;
    assert.equal(info.source, "example/rootmod@" + commit);
    assert.equal(info.url, "https://github.com/example/rootmod/tree/" + commit);
  }
  const { root } = call(["install", "example/fixture@" + base]);
  const applied = call(["add", "https://github.com/example/rootmod"], 0, root);
  assert.equal(git(root, "show", applied.branch + ":item.txt"), "rooted");
});
