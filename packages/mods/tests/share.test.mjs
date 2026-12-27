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
import { inflateRawSync } from "node:zlib";

import { remoteMod } from "../src/packages.ts";
import { readSharedZip, share } from "../src/share.ts";

const PRIVATE = "SYNTHETIC-PRIVATE-7f3a";
const UNRELATED = "UNRELATED-EDIT-91c2";
const git = (cwd, ...args) =>
  execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
const lines = (edit = {}) =>
  Array.from({ length: 30 }, (_, i) => edit[i] ?? "line " + i).join("\n") +
  "\n";

function setup(t) {
  const home = realpathSync(mkdtempSync(join(tmpdir(), "an-share-")));
  const env = { ...process.env };
  t.after(() => {
    process.env = env;
    rmSync(home, { recursive: true, force: true });
  });
  Object.assign(process.env, {
    HOME: home,
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_AUTHOR_NAME: "Fixture",
    GIT_AUTHOR_EMAIL: "test@example.invalid",
    GIT_COMMITTER_NAME: "Fixture",
    GIT_COMMITTER_EMAIL: "test@example.invalid",
    GIT_CONFIG_COUNT: "2",
    GIT_CONFIG_KEY_0: "url.file://" + home + "/remotes/.insteadOf",
    GIT_CONFIG_VALUE_0: "https://github.com/",
    // A user's own diff settings must not change the package.
    GIT_CONFIG_KEY_1: "diff.noprefix",
    GIT_CONFIG_VALUE_1: "true",
  });
  const remote = join(home, "remotes/me/agent-native-mods.git");
  mkdirSync(remote, { recursive: true });
  git(remote, "init", "-q", "--bare", "-b", "main");
  const seed = join(home, "seed");
  git(home, "clone", "-q", remote, seed);
  git(seed, "commit", "-q", "--allow-empty", "-m", "start");
  git(seed, "push", "-q", "origin", "HEAD:main");

  const repo = join(home, "app");
  mkdirSync(repo);
  git(repo, "init", "-q", "-b", "main");
  writeFileSync(join(repo, "item.txt"), lines());
  writeFileSync(join(repo, "notes.txt"), "notes\n");
  git(repo, "add", ".");
  git(repo, "commit", "-qm", "base");
  git(repo, "remote", "add", "origin", "https://github.com/me/app.git");
  // Stage only the first hunk of item.txt. A second hunk and a private string
  // in another file stay local.
  writeFileSync(join(repo, "item.txt"), lines({ 2: "shared change" }));
  git(repo, "add", "item.txt");
  writeFileSync(
    join(repo, "item.txt"),
    lines({ 2: "shared change", 25: UNRELATED }),
  );
  writeFileSync(join(repo, "notes.txt"), PRIVATE + "\n");
  writeFileSync(join(repo, "untracked.txt"), PRIVATE + "\n");
  const remoteRefs = () => git(remote, "for-each-ref", "--format=%(refname)");
  return { home, repo, remote, remoteRefs };
}

// Every entry of a ZIP, inflated, without the reader under test.
function unpack(path) {
  const bytes = readFileSync(path),
    entries = {};
  for (let at = 0; bytes.readUInt32LE(at) === 0x04034b50; ) {
    const packed = bytes.readUInt32LE(at + 18),
      start = at + 30 + bytes.readUInt16LE(at + 26);
    entries[bytes.toString("utf8", at + 30, start)] = inflateRawSync(
      bytes.subarray(start, start + packed),
    ).toString();
    at = start + packed;
  }
  return entries;
}
const clean = (text) => {
  assert.doesNotMatch(text, new RegExp(PRIVATE));
  assert.doesNotMatch(text, new RegExp(UNRELATED));
};
const title = ["--title", "Shared change"];

test("preview writes nothing and the ZIP holds only the staged hunk", async (t) => {
  const { home, repo } = setup(t);
  const zip = join(home, "mod.zip");
  const plan = await share([...title, "--zip", zip], repo);
  assert.equal(plan.state, "planned");
  assert.equal(plan.selection, "staged");
  assert.match(plan.package["changes.patch"], /\+shared change/);
  assert.match(plan.brief, /\+shared change/);
  clean(JSON.stringify(plan));
  assert.ok(!existsSync(zip));

  await assert.rejects(
    share([...title, "--zip", zip, "--yes"], repo),
    /Preview first/,
  );
  const saved = await share(
    [...title, "--zip", zip, "--yes", "--digest", plan.digest],
    repo,
  );
  assert.equal(saved.zip, zip);
  const entries = unpack(zip);
  assert.deepEqual(Object.keys(entries), [
    "mod.json",
    "README.md",
    "changes.patch",
  ]);
  assert.deepEqual(entries, plan.package);
  clean(Object.values(entries).join(""));

  const mod = readSharedZip(zip);
  assert.equal(mod.digest, plan.digest);
  assert.equal(mod.repo, "me/app");
  const other = join(home, "other");
  git(home, "clone", "-q", repo, other);
  writeFileSync(join(home, "p"), mod.patch);
  git(other, "apply", "--index", join(home, "p"));
  assert.equal(
    readFileSync(join(other, "item.txt"), "utf8"),
    lines({ 2: "shared change" }),
  );

  await assert.rejects(
    share([...title, "--zip", zip, "--yes", "--digest", plan.digest], repo),
    /Already exists/,
  );
});

test("a changed selection is not exported under an old preview", async (t) => {
  const { home, repo } = setup(t);
  const zip = join(home, "mod.zip");
  const { digest } = await share(title, repo);
  git(repo, "add", "notes.txt");
  await assert.rejects(
    share([...title, "--zip", zip, "--yes", "--digest", digest], repo),
    /changed since your preview/,
  );
  assert.ok(!existsSync(zip));
});

test("--all and paths select tracked changes without staging", async (t) => {
  const { repo } = setup(t);
  const all = await share([...title, "--all", "item.txt"], repo);
  assert.equal(all.selection, "all");
  // Git's hunk headings copy lines from outside the hunk.
  assert.doesNotMatch(all.package["changes.patch"], /^@@ .* @@./m);
  assert.match(all.package["changes.patch"], new RegExp(UNRELATED));
  assert.doesNotMatch(all.package["changes.patch"], new RegExp(PRIVATE));
});

test("a private path in the selected lines stops the export", async (t) => {
  const { repo } = setup(t);
  writeFileSync(join(repo, "notes.txt"), "/Users/someone/secret\n");
  git(repo, "add", "notes.txt");
  await assert.rejects(share(title, repo), /private path or credential/);
});

test("GitHub publishing needs --public and pushes the same package", async (t) => {
  const { home, repo, remote, remoteRefs } = setup(t);
  const to = [...title, "--github", "me/agent-native-mods"];
  const plan = await share(to, repo);
  const yes = ["--yes", "--digest", plan.digest];
  assert.equal(plan.github.path, "mods/shared-change");
  assert.equal((await share([...to, ...yes], repo)).state, "planned");
  assert.equal((await share([...to, "--public"], repo)).state, "planned");
  assert.equal(remoteRefs(), "refs/heads/main");

  const zip = join(home, "mod.zip");
  const sent = await share([...to, "--zip", zip, "--public", ...yes], repo);
  const branch = "refs/heads/" + sent.github.branch.slice("refs/heads/".length);
  assert.ok(remoteRefs().includes(branch));
  const files = git(remote, "ls-tree", "-r", "--name-only", branch).split("\n");
  assert.deepEqual(files, [
    "mods/shared-change/README.md",
    "mods/shared-change/changes.patch",
    "mods/shared-change/mod.json",
  ]);
  const entries = unpack(zip);
  for (const [name, text] of Object.entries(entries))
    assert.equal(
      execFileSync("git", ["show", branch + ":mods/shared-change/" + name], {
        cwd: remote,
        encoding: "utf8",
      }),
      text,
    );
  clean(git(remote, "log", "-p", "--all"));
  assert.equal(remoteMod(sent.github.ref).patch, entries["changes.patch"]);
});

test("the ZIP reader refuses anything but the three package files", async (t) => {
  const { home, repo } = setup(t);
  const zip = join(home, "mod.zip");
  const { digest } = await share(title, repo);
  await share([...title, "--zip", zip, "--yes", "--digest", digest], repo);
  const good = readFileSync(zip);
  const bad = (bytes) => {
    const path = join(home, "bad.zip");
    writeFileSync(path, bytes);
    assert.throws(() => readSharedZip(path), /Expected/);
  };
  const renamed = Buffer.from(good);
  for (
    let at = renamed.indexOf("README.md");
    at >= 0;
    at = renamed.indexOf("README.md")
  )
    renamed.write("../esc.md", at);
  bad(renamed);
  bad(good.subarray(0, good.length - 1));
  bad(Buffer.concat([good, Buffer.from("x")]));
  const corrupt = Buffer.from(good);
  corrupt[45] ^= 0xff;
  bad(corrupt);
  bad(Buffer.from("not a zip"));
});
