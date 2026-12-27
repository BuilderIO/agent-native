import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

import { liveComponentCommand, shortcut } from "../src/apps.ts";
import { catalogData, listing } from "../src/catalog.ts";
import { hasPrivateText, paths, remoteLocation } from "../src/packages.ts";
import { hash, withLease, rootOf } from "../src/runtime.ts";
import { trashUnusedCopies } from "../src/unused-copies.ts";
import { job } from "../src/updates.ts";
const cli = resolve("src/cli.ts");
const git = (cwd, ...args) =>
  execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
function setup(
  t,
  runnable = false,
  files = {},
  prefix = join(tmpdir(), "an-mods-"),
) {
  const home = realpathSync(mkdtempSync(prefix));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const repo = join(home, "fixture");
  mkdirSync(repo);
  git(repo, "init", "-q", "-b", "main");
  const file = join(repo, "item.txt");
  writeFileSync(file, "original\n");
  writeFileSync(join(repo, "README.md"), "baseline\n");
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(join(repo, name, ".."), { recursive: true });
    writeFileSync(join(repo, name), text);
  }
  if (runnable) {
    writeFileSync(
      join(repo, "package.json"),
      JSON.stringify({ scripts: { start: "node start.js" } }),
    );
    writeFileSync(
      join(repo, "start.js"),
      'require("node:fs").writeFileSync(process.env.HOME + "/ran", process.cwd())',
    );
  }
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
    NODE_OPTIONS:
      "--import=" + new URL("./fixtures/revocations.mjs", import.meta.url).href,
    USERPROFILE: home,
    T3CODE_HOME: join(home, ".agent-native-desktop"),
    XDG_DATA_HOME: "",
    AGENT_NATIVE_APPS_DIR: "",
    AGENT_NATIVE_MODS_CATALOG: resolve("../docs/public/mods/index.json"),
    GIT_ALLOW_PROTOCOL: "file",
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
  function mod(id, target = "item.txt") {
    const path = join(repo, target);
    const original = readFileSync(path);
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
        checks: [{ file: target, includes: id }],
      },
    };
    writeFileSync(join(dir, "mod.json"), JSON.stringify(man));
    writeFileSync(join(dir, "README.md"), id);
    writeFileSync(path, id + "\n");
    writeFileSync(
      join(dir, "changes.patch"),
      execFileSync("git", ["diff", "--full-index"], { cwd: repo }),
    );
    writeFileSync(path, original);
    return dir;
  }
  return { home, call, base, repo, mod, env };
}
test("clone, plan, apply, edit a real conflict, verify, remove and roll back without touching the original index", (t) => {
  const { home, call, mod, base, env } = setup(t);
  if (process.platform === "darwin") env.PATH = "/usr/bin:/bin";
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
  const plain = spawnSync(process.execPath, [cli, "add", second], {
    cwd: root,
    env,
    encoding: "utf8",
  });
  assert.equal(plain.status, 4);
  assert.match(
    plain.stderr,
    /^second doesn't fit .* Your app hasn't changed\./,
  );
  assert.ok(
    plain.stderr.includes("  /an-mod-add " + second + " --repo " + root),
  );
  assert.ok(plain.stderr.includes("  npx an-mod skills install"));
  assert.ok(!plain.stderr.includes("diff --git"));
  assert.equal(run(["status"]).commit, one.commit);
  const resolveOp = ["resolve", clash.operation];
  const file = join(clash.candidate, "item.txt");
  // Coarse timestamps can leave the same cached stat for a same-size rewrite.
  git(root, "config", "core.checkStat", "minimal");
  git(root, "config", "core.trustctime", "false");
  writeFileSync(file, "first and second initial\n");
  utimesSync(file, 1700000000, 1700000000);
  writeFileSync(join(clash.candidate, "extra"), "unsafe");
  run([...resolveOp, "--verify"], 2);
  rmSync(join(clash.candidate, "extra"));
  run([...resolveOp, "--verify"]);
  writeFileSync(file, "first and second changed\n");
  utimesSync(file, 1700000000, 1700000000);
  run([...resolveOp, "--commit"], 3);
  run([...resolveOp, "--verify"]);
  const two = run([...resolveOp, "--commit"]);
  assert.equal(two.mods[1].adapted, true);
  assert.equal(run([...resolveOp, "--commit"]).commit, two.commit);
  assert.equal(run(["remove", "second"]).payload, one.payload);
  const restored = run(["rollback"]);
  assert.equal(restored.payload, two.payload);
  const receipt = JSON.parse(
    readFileSync(
      join(root, ".git/agent-native/operations", restored.operation + ".json"),
      "utf8",
    ),
  );
  assert.equal(receipt.result, restored.commit);
  assert.deepEqual(
    receipt.stack,
    JSON.parse(
      git(root, "show", restored.commit + ":.agent-native/mods.lock.json"),
    ),
  );
  assert.equal(git(root, "rev-parse", "HEAD"), base);
  assert.equal(git(root, "write-tree"), staged);
  assert.equal(readFileSync(original, "utf8"), "personal\n");
  assert.equal(
    git(root, "show", one.branch + ":item.txt"),
    "first and second changed",
  );
});
test("apps can commit files that their own filter rules would rewrite", (t) => {
  const { home, call, mod, base } = setup(t, false, {
    ".gitattributes": "*.bin filter=media -text\nitem.txt filter=media\n",
    "clip.bin": "raw\n",
  });
  const { root } = call([
    "install",
    "example/fixture@" + base,
    "--dir",
    join(home, "my apps"),
  ]);
  git(root, "config", "filter.media.clean", "sed s/raw/pointer/");
  git(root, "config", "filter.media.smudge", "cat");
  git(root, "config", "filter.media.required", "true");
  const run = (args, code) => call(args, code, root);
  const one = run(["add", mod("first")]);
  const clash = run(["add", mod("second")], 4);
  writeFileSync(join(clash.candidate, "item.txt"), "first and second raw\n");
  run(["resolve", clash.operation, "--verify"]);
  const two = run(["resolve", clash.operation, "--commit"]);
  assert.equal(git(root, "show", two.commit + ":clip.bin"), "raw");
  // Files the mod changes still go through the app's own filters.
  assert.equal(
    git(root, "show", two.commit + ":item.txt"),
    "first and second pointer",
  );
  assert.ok(!existsSync(clash.candidate));
  assert.equal(run(["remove", "second"]).payload, one.payload);
});
test("a save during cleanup survives in apps with files their filters would rewrite", (t) => {
  for (const place of ["path", "folder"]) {
    const { home, repo, call, mod, env } = setup(t, false, {
      ".gitattributes": "*.bin filter=media -text\n",
      "clip.bin": "raw\n",
    });
    const [first, second] = [mod("first"), mod("second")];
    git(repo, "config", "filter.media.clean", "sed s/raw/pointer/");
    git(repo, "config", "filter.media.smudge", "cat");
    call(["add", first], 0, repo);
    const clash = call(["add", second], 4, repo);
    writeFileSync(join(clash.candidate, "item.txt"), "first and second\n");
    call(["resolve", clash.operation, "--verify"], 0, repo);
    utimesSync(join(clash.candidate, "clip.bin"), 1e9, 1e9);
    // Save the filtered file after the cleanup has read its bytes: into the
    // checkout before it moves, or to its old path right after.
    const wrapper = join(home, "git");
    writeFileSync(
      wrapper,
      `#!/bin/sh
export PATH="$ORIGINAL_PATH"
if [ "$1 $2" = "worktree move" ] && [ ! -e "$HOME/moved" ]; then
  touch "$HOME/moved"
  if [ "$PLACE" = folder ]; then echo late edit > "$3/clip.bin"; exec git "$@"; fi
  git "$@" || exit 1
  mkdir -p "$3" && echo late edit > "$3/clip.bin"
  exit 0
fi
exec git "$@"
`,
      { mode: 0o755 },
    );
    env.ORIGINAL_PATH = env.PATH;
    env.PATH = home + ":" + env.PATH;
    env.PLACE = place;
    const { error } = call(["resolve", clash.operation, "--commit"], 3, repo);
    assert.match(error, /Save the remaining edits/);
    assert.equal(
      readFileSync(join(clash.candidate, "clip.bin"), "utf8"),
      "late edit\n",
    );
  }
});
test("an app's own merge rules still ask for a manual resolution", (t) => {
  const text = (changes = {}) =>
    [..."abcdefghij"].map((l) => (changes[l] ?? l) + "\n").join("");
  const { home, repo, call, mod, base } = setup(t, false, {
    ".gitattributes": "manual.txt merge=binary\n",
    "manual.txt": text(),
    "merged.txt": text(),
  });
  const { root } = call([
    "install",
    "example/fixture@" + base,
    "--dir",
    join(home, "my apps"),
  ]);
  const edit = (id, target, line) => {
    const dir = mod(id, target);
    writeFileSync(join(repo, target), text({ [line]: id }));
    writeFileSync(
      join(dir, "changes.patch"),
      git(repo, "diff", "--full-index") + "\n",
    );
    git(repo, "checkout", "--", target);
    return dir;
  };
  // Neighboring edits need a three-way merge. Only one file allows it.
  call(["add", edit("merged-one", "merged.txt", "c")], 0, root);
  call(["add", edit("merged-two", "merged.txt", "e")], 0, root);
  call(["add", edit("manual-one", "manual.txt", "c")], 0, root);
  call(["add", edit("manual-two", "manual.txt", "e")], 4, root);
});
test("conflict resolution preserves separately staged edits in the detached candidate", (t) => {
  const { repo, call, mod, home, env } = setup(t);
  const run = (args, code) => call(args, code, repo);
  const first = run(["add", mod("first")]);
  const { candidate, operation } = run(["add", mod("second")], 4);
  const resolve = (flag, code) => run(["resolve", operation, flag], code);
  const file = join(candidate, "item.txt");
  writeFileSync(file, "first and second\n");
  resolve("--verify");
  for (const path of [file, join(candidate, "README.md")]) {
    const original = readFileSync(path);
    writeFileSync(path, "staged draft\n");
    git(candidate, "add", path);
    const staged = git(candidate, "write-tree");
    writeFileSync(path, original);
    for (const flag of ["--verify", "--commit"]) {
      resolve(flag, 3);
      assert.equal(git(candidate, "write-tree"), staged);
      assert.deepEqual(readFileSync(path), original);
      assert.equal(git(repo, "rev-parse", first.branch), first.commit);
    }
    git(candidate, "add", path);
  }
  // Let another Git client stage a draft after the first index comparison.
  const wrapper = join(home, "git");
  writeFileSync(
    wrapper,
    `#!/bin/sh
export PATH="$ORIGINAL_PATH"
if [ "$1 $2" = "diff --cached" ] && [ ! -e "$HOME/staged" ]; then
  git "$@" || exit 1
  unset GIT_INDEX_FILE
  draft=$(echo concurrent | git hash-object -w --stdin) || exit 1
  git update-index --cacheinfo "100644,$draft,item.txt" && touch "$HOME/staged"
  exit $?
fi
exec git "$@"
`,
    { mode: 0o755 },
  );
  env.ORIGINAL_PATH = env.PATH;
  env.PATH = home + ":" + env.PATH;
  resolve("--commit", 3);
  assert.equal(git(candidate, "show", ":item.txt"), "concurrent");
  assert.equal(readFileSync(file, "utf8"), "first and second\n");
  assert.equal(git(repo, "rev-parse", first.branch), first.commit);
  git(candidate, "add", file);
  assert.equal(resolve("--commit").mods.length, 2);
});
test("retry after a crash during staging recovers only the mod writer's index lock", (t) => {
  const { home, repo, call, mod, env } = setup(t);
  const first = call(["add", mod("first")], 0, repo);
  const { candidate, operation } = call(["add", mod("second")], 4, repo);
  const file = join(candidate, "item.txt");
  writeFileSync(file, "first and second\n");
  const verify = ["resolve", operation, "--verify"];
  const lock =
    git(
      candidate,
      "rev-parse",
      "--path-format=absolute",
      "--git-path",
      "index",
    ) + ".lock";
  const hook = join(home, "interrupt.mjs");
  writeFileSync(
    hook,
    `import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
const rename = fs.renameSync;
fs.renameSync = (from, to) => {
  if (from === ${JSON.stringify(lock)}) process.kill(process.pid, "SIGKILL");
  return rename(from, to);
};
syncBuiltinESMExports();
`,
  );
  const crash = () => {
    const result = spawnSync(
      process.execPath,
      ["--import", hook, cli, ...verify],
      {
        cwd: repo,
        env,
      },
    );
    assert.equal(result.signal, "SIGKILL");
    assert.equal(git(repo, "rev-parse", first.branch), first.commit);
    assert.equal(readFileSync(file, "utf8"), "first and second\n");
    return readFileSync(lock);
  };
  crash();
  // A previous Git child may still own the old per-operation staging path.
  const interrupted = join(
    rootOf(repo).common,
    "agent-native",
    operation + ".index.lock",
  );
  writeFileSync(interrupted, "partial index", { flag: "wx" });
  assert.equal(call(verify, 0, repo).state, "verified");
  assert.equal(readFileSync(interrupted, "utf8"), "partial index");
  const contents = crash();
  rmSync(lock);
  writeFileSync(lock, contents, { flag: "wx" });
  call(verify, 3, repo);
  assert.deepEqual(readFileSync(lock), contents);
  rmSync(lock);
  assert.equal(
    call(["resolve", operation, "--commit"], 0, repo).mods.length,
    2,
  );
});

test("a failed ref update cannot turn verification into publication or replay an older edit", (t) => {
  const { repo, call, mod } = setup(t);
  const run = (args, code) => call(args, code, repo);
  const one = run(["add", mod("first")]);
  const clash = run(["add", mod("second")], 4);
  const file = join(clash.candidate, "item.txt");
  const resolve = (mode, code) => run(["resolve", clash.operation, mode], code);

  writeFileSync(file, "first and second\n");
  resolve("--verify");
  const lock = join(rootOf(repo).common, "refs/heads", one.branch + ".lock");
  writeFileSync(lock, "", { flag: "wx" });
  assert.match(resolve("--commit", 1).error, /cannot lock ref/);
  rmSync(lock);
  assert.equal(run(["status"]).commit, one.commit);

  git(clash.candidate, "switch", "-qc", "personal");
  writeFileSync(file, "staged personal edit\n");
  git(clash.candidate, "add", "item.txt");
  writeFileSync(file, "first and second\n");
  for (const flag of ["--verify", "--commit"]) {
    resolve(flag, 3);
    assert.equal(
      git(clash.candidate, "show", ":item.txt"),
      "staged personal edit",
    );
    assert.equal(git(repo, "rev-parse", one.branch), one.commit);
  }
  git(clash.candidate, "switch", "-q", "--detach");
  git(clash.candidate, "add", "item.txt");

  writeFileSync(file, "first and second revised\n");
  resolve("--commit", 3);
  assert.equal(resolve("--verify").state, "verified");
  assert.equal(run(["status"]).commit, one.commit);
  const result = resolve("--commit");
  assert.equal(
    git(repo, "show", result.branch + ":item.txt"),
    "first and second revised",
  );
  assert.equal(existsSync(clash.candidate), false);
  assert.equal(run(["rollback"]).payload, one.payload);
});
for (const phase of ["--verify", "--commit"]) {
  test(`switching the original branch during ${phase} keeps a multi-mod conflict retryable`, (t) => {
    const { repo, call, mod } = setup(t);
    const run = (args, code) => call(args, code, repo);
    const first = run(["add", mod("first")]);
    const { candidate, operation } = run(
      ["add", mod("second"), mod("third", "README.md")],
      4,
    );
    writeFileSync(join(candidate, "item.txt"), "first and second\n");
    const resolve = (flag, code) => run(["resolve", operation, flag], code);
    if (phase === "--commit") resolve("--verify");

    // Switch to another branch at the same commit while Git stages the candidate.
    git(repo, "branch", "other");
    const hook = join(rootOf(repo).common, "hooks", "post-index-change");
    writeFileSync(
      hook,
      '#!/bin/sh\ngit --git-dir="$HOME/fixture/.git" symbolic-ref HEAD refs/heads/other\n',
      { mode: 0o755 },
    );
    resolve(phase, 3);
    rmSync(hook);
    assert.equal(git(repo, "branch", "--show-current"), "other");
    assert.equal(git(repo, "rev-parse", first.branch), first.commit);
    git(repo, "switch", "-q", "main");
    assert.equal(resolve("--verify").state, "verified");
    assert.equal(run(["status"]).commit, first.commit);
    assert.deepEqual(
      resolve("--commit").mods.map((m) => [m.id, m.adapted]),
      [
        ["first", false],
        ["second", true],
        ["third", false],
      ],
    );
  });
}
// Leave Git's real index and working files in place, but interrupt the
// writer before it can record either a clean apply or a new conflict.
function interruptApply(home, env, resolve) {
  const wrapper = join(home, "git");
  writeFileSync(
    wrapper,
    `#!/bin/sh
export PATH="$ORIGINAL_PATH"
if [ "$1 $2" = "apply --index" ]; then
  shift
  git apply --3way "$@" 2>/dev/null
  exit 1
fi
exec git "$@"
`,
    { mode: 0o755 },
  );
  env.ORIGINAL_PATH = env.PATH;
  env.PATH = home + ":" + env.PATH;
  resolve("--commit", 1);
  env.PATH = env.ORIGINAL_PATH;
}
test("retry reports the next conflict after Git wrote it before the interruption", (t) => {
  const { repo, call, mod, home, env } = setup(t);
  const run = (args, code) => call(args, code, repo);
  const first = run(["add", mod("first")]);
  const { candidate, operation } = run(["add", mod("second"), mod("third")], 4);
  const file = join(candidate, "item.txt");
  const resolve = (flag, code) => run(["resolve", operation, flag], code);
  writeFileSync(file, "first and second\n");
  resolve("--verify");
  interruptApply(home, env, resolve);
  assert.ok(git(candidate, "ls-files", "-u", "item.txt"));
  const note = join(candidate, "README.md");
  writeFileSync(note, "private draft\n");
  git(candidate, "add", note);
  writeFileSync(note, "baseline\n");
  resolve("--commit", 3);
  assert.equal(git(candidate, "show", ":README.md"), "private draft");
  git(candidate, "add", note);
  const edited = "first and second with third\n";
  writeFileSync(file, edited);
  const next = resolve("--commit", 4);
  assert.equal(next.failed, "third");
  assert.equal(next.operation, operation);
  assert.equal(next.candidate, candidate);
  assert.equal(readFileSync(file, "utf8"), edited);
  assert.equal(git(repo, "rev-parse", first.branch), first.commit);
  assert.equal(resolve("--verify").state, "verified");
  const result = resolve("--commit");
  assert.deepEqual(
    result.mods.map((m) => [m.id, m.adapted]),
    [
      ["first", false],
      ["second", true],
      ["third", true],
    ],
  );
  assert.equal(git(repo, "show", result.commit + ":item.txt"), edited.trim());
});
test("retry accepts a staged resolution among interrupted conflicts without losing a separate draft", (t) => {
  const { repo, call, mod, home, env } = setup(t);
  const run = (args, code) => call(args, code, repo);
  const note = join(repo, "README.md");
  writeFileSync(note, "first note\n");
  const first = mod("first");
  writeFileSync(note, "third note\n");
  const third = mod("third");
  writeFileSync(note, "baseline\n");
  const installed = run(["add", first]);
  const { candidate, operation } = run(["add", mod("second"), third], 4);
  const resolve = (flag, code) => run(["resolve", operation, flag], code);
  const file = join(candidate, "item.txt");
  writeFileSync(file, "first and second\n");
  resolve("--verify");
  interruptApply(home, env, resolve);
  const other = join(candidate, "README.md");
  writeFileSync(other, "separate draft\n");
  git(candidate, "add", other);
  writeFileSync(other, "first and third notes\n");
  resolve("--verify", 3);
  assert.equal(git(candidate, "show", ":README.md"), "separate draft");
  assert.equal(readFileSync(other, "utf8"), "first and third notes\n");
  git(candidate, "add", other);
  const index = git(candidate, "ls-files", "--stage");
  assert.equal(resolve("--commit", 4).failed, "third");
  assert.equal(git(candidate, "ls-files", "--stage"), index);
  assert.equal(git(repo, "rev-parse", installed.branch), installed.commit);
  resolve("--verify", 2);
  writeFileSync(file, "first and second and third\n");
  assert.equal(resolve("--verify").state, "verified");
  const { commit } = resolve("--commit");
  assert.equal(
    git(repo, "show", commit + ":README.md"),
    "first and third notes",
  );
  assert.equal(
    git(repo, "show", commit + ":item.txt"),
    "first and second and third",
  );
});
test("a conflict can adapt clean files from the same patch without replacing staged drafts", (t) => {
  const { repo, call, mod } = setup(t);
  const run = (args, code) => call(args, code, repo);
  const first = run(["add", mod("first")]);
  const note = join(repo, "README.md");
  writeFileSync(note, "second note\n");
  const second = mod("second");
  writeFileSync(note, "baseline\n");
  const { candidate, operation } = run(["add", second], 4);
  const resolve = (flag, code) => run(["resolve", operation, flag], code);
  const clean = join(candidate, "README.md");
  assert.equal(git(candidate, "show", ":README.md"), "second note");
  writeFileSync(join(candidate, "item.txt"), "first and second\n");
  writeFileSync(clean, "private draft\n");
  git(candidate, "add", "README.md");
  writeFileSync(clean, "edited note\n");
  resolve("--verify", 3);
  assert.equal(git(candidate, "show", ":README.md"), "private draft");
  assert.equal(readFileSync(clean, "utf8"), "edited note\n");
  assert.equal(git(repo, "rev-parse", first.branch), first.commit);
  writeFileSync(clean, "second note\n");
  git(candidate, "add", "README.md");
  writeFileSync(clean, "edited note\n");
  assert.equal(resolve("--verify").state, "verified");
  const result = resolve("--commit");
  assert.equal(git(repo, "show", result.commit + ":README.md"), "edited note");
  assert.equal(
    git(repo, "show", result.commit + ":item.txt"),
    "first and second",
  );
});
test("retry keeps a clean trailing mod distinct from the resolved conflict", (t) => {
  const { repo, call, mod, home, env } = setup(t);
  const run = (args, code) => call(args, code, repo);
  const first = run(["add", mod("first")]);
  const { candidate, operation } = run(
    ["add", mod("second"), mod("third", "README.md")],
    4,
  );
  writeFileSync(join(candidate, "item.txt"), "first and second\n");
  const resolve = (flag, code) => run(["resolve", operation, flag], code);
  resolve("--verify");
  interruptApply(home, env, resolve);
  assert.equal(git(candidate, "show", ":README.md"), "third");
  assert.equal(git(repo, "rev-parse", first.branch), first.commit);
  const file = join(candidate, "README.md");
  writeFileSync(file, "third with a private draft\n");
  git(candidate, "add", file);
  writeFileSync(file, "third\n");
  resolve("--commit", 3);
  assert.equal(
    git(candidate, "show", ":README.md"),
    "third with a private draft",
  );
  git(candidate, "add", file);
  assert.equal(resolve("--verify").state, "verified");
  assert.equal(git(repo, "rev-parse", first.branch), first.commit);
  const lock = join(rootOf(repo).common, "refs/heads", first.branch + ".lock");
  writeFileSync(lock, "", { flag: "wx" });
  assert.match(resolve("--commit", 1).error, /cannot lock ref/);
  rmSync(lock);
  assert.equal(resolve("--verify").state, "verified");
  assert.deepEqual(
    resolve("--commit").mods.map((m) => [m.id, m.adapted]),
    [
      ["first", false],
      ["second", true],
      ["third", false],
    ],
  );
});
test("retry after publication preserves newer candidate edits and finishes cleanup once", (t) => {
  const { repo, call, mod } = setup(t);
  const run = (args, code) => call(args, code, repo);
  const first = run(["add", mod("first")]);
  const { candidate, operation } = run(["add", mod("second")], 4);
  const file = join(candidate, "item.txt");
  const resolve = (flag, code) => run(["resolve", operation, flag], code);
  writeFileSync(file, "first and second\n");
  resolve("--verify");

  // Block cleanup after Git has already advanced the review branch.
  git(repo, "worktree", "lock", candidate);
  resolve("--commit", 1);
  const published = git(repo, "rev-parse", first.branch);
  assert.equal(git(repo, "show", published + ":item.txt"), "first and second");
  git(repo, "worktree", "unlock", candidate);

  writeFileSync(file, "later edit\n");
  resolve("--commit", 3);
  assert.equal(readFileSync(file, "utf8"), "later edit\n");
  assert.equal(git(repo, "rev-parse", first.branch), published);
  git(candidate, "add", "item.txt");
  writeFileSync(file, "first and second\n");
  resolve("--verify", 3);
  assert.equal(git(candidate, "show", ":item.txt"), "later edit");
  git(candidate, "add", "item.txt");
  const note = join(candidate, "note");
  writeFileSync(note, "keep");
  resolve("--commit", 3);
  assert.equal(readFileSync(note, "utf8"), "keep");
  rmSync(note);
  assert.equal(resolve("--commit").commit, published);
  assert.equal(existsSync(candidate), false);
  assert.equal(resolve("--commit").commit, published);
  assert.equal(run(["rollback"]).payload, first.payload);
});
test("retry after a stopped writer removes only its clean unpublished checkout", (t) => {
  if (process.platform !== "linux" && process.platform !== "darwin")
    return t.skip("Lease recovery requires a boot identifier");
  const { repo, call, mod, env } = setup(t);
  const common = rootOf(repo).common;
  const runtime = new URL("../src/runtime.ts", import.meta.url).href;
  const stop = () => {
    const child = spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `import { withLease } from ${JSON.stringify(runtime)};
         withLease(".git", () => process.exit(17));`,
      ],
      { cwd: repo, env },
    );
    assert.equal(child.status, 17, child.stderr.toString());
    const { id } = JSON.parse(
      readFileSync(join(common, "agent-native/writer/owner")),
    );
    const candidate = join(common, "agent-native/candidates", id);
    git(repo, "worktree", "add", "-q", "--detach", candidate);
    return candidate;
  };
  const edited = stop();
  writeFileSync(join(edited, "item.txt"), "personal");
  const abandoned = stop();
  const first = mod("first");
  call(["add", first, "--plan"], 0, repo);
  assert.ok(existsSync(abandoned));
  call(["add", first], 0, repo);
  assert.equal(existsSync(abandoned), false);
  assert.equal(readFileSync(join(edited, "item.txt"), "utf8"), "personal");
  assert.ok(!git(repo, "worktree", "list", "--porcelain").includes(abandoned));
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
  const bases = new Map(data.apps.map((app) => [app.id, app.base]));
  for (const mod of data.mods) {
    assert.equal(mod.status, mod.source ? "source" : "desktop", mod.id);
    assert.equal(listing(data, mod.id), mod);
    if (mod.source) {
      assert.equal(mod.source.base, bases.get(mod.app), mod.id);
      assert.equal(listing(data, mod.source.id), mod);
    }
  }
  assert.equal(
    listing(data, "excalidraw-code"),
    listing(data, "excalidraw-code-window"),
  );
  assert.equal(listing(data, "ghostty-fix-this-error").status, "desktop");
  assert.equal(listing(data, "ghostty-tag-agent").status, "source");
  // oracle-change: Explode layers was withdrawn from the source catalog.
  assert.equal(listing(data, "figcraft-explode-layers").status, "desktop");
  assert.equal(listing(data, "figcraft-explode-layers").source, undefined);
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
      "https://www.agent-native.com/apps/mods/code-server-route-comments/",
    );
  }
});
test("search matches the Store's aliases and normalized words in any order", (t) => {
  const { call } = setup(t);
  const catalog = ["--catalog", resolve("../docs/public/mods/index.json")];
  for (const command of ["search", "find"]) {
    const result = call([command, "comments", "VS_Code", "route", ...catalog]);
    assert.deepEqual(
      result.mods.map((m) => m.id),
      ["code-server-route-comments"],
    );
    assert.equal(
      call([command, "table-paste", "--repo", "excalidraw", ...catalog]).mods[0]
        .id,
      "excalidraw-paste-table",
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
test("workflow and executable source files with spaces are valid", () => {
  const file = ".github/workflows/my build.yml";
  assert.deepEqual(
    paths(
      `diff --git a/${file} b/${file}\nindex abc..def 100755\n--- a/${file}\t\n+++ b/${file}\t\n@@ -1 +1 @@\n-a\n+b\n`,
    ),
    [file],
  );
});
test("unsafe patch formats fail closed", () => {
  for (const name of [
    ".git/config",
    "../bad",
    ".agent-native/mods.lock.json",
    "node_modules/unsafe.js",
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
test("add accepts a published Store folder, and publishing keeps the stricter rule", (t) => {
  const { home, call, mod, repo } = setup(t);
  const folder = mod("dark");
  const app = join(home, "app");
  git(home, "clone", "-q", repo, app);
  const origin = "https://github.com/excalidraw/excalidraw.git";
  git(app, "remote", "set-url", "origin", origin);

  // The Store shape: schema 1, no target, listing media and older patches.
  const { target, ...manifest } = JSON.parse(
    readFileSync(join(folder, "mod.json"), "utf8"),
  );
  writeFileSync(
    join(folder, "mod.json"),
    JSON.stringify({ ...manifest, schemaVersion: 1, app: "excalidraw" }),
  );
  const digest = hash(
    JSON.stringify(
      ["mod.json", "README.md", "changes.patch"].map((file) =>
        readFileSync(join(folder, file), "utf8"),
      ),
    ),
  );
  for (const name of ["assets", "previous"]) {
    mkdirSync(join(folder, name));
    writeFileSync(join(folder, name, "extra.txt"), "never applied\n");
  }
  cpSync(folder, join(repo, "mods/dark"), { recursive: true });
  git(repo, "add", "mods");
  git(
    repo,
    "-c",
    "user.email=test@example.invalid",
    "-c",
    "user.name=Fixture",
    "commit",
    "-qm",
    "Store folder",
  );
  git(repo, "push", "-q", join(home, "fixture.git"), "HEAD:main");

  assert.equal(call(["info", folder]).mod.source, "local:" + digest);
  const added = call(["add", "example/fixture/mods/dark", "--repo", app]);
  assert.equal(git(app, "show", added.branch + ":item.txt"), "dark");
  assert.doesNotMatch(
    git(app, "ls-tree", "-r", "--name-only", added.branch),
    /assets|previous/,
  );
  const removed = call(["remove", "dark", "--repo", app]);
  assert.equal(git(app, "show", removed.branch + ":item.txt"), "original");

  for (const args of [
    ["validate", folder],
    ["publish", folder, "--to", "example/fixture/mods/other", "--dry-run"],
  ])
    assert.match(call(args, 2).error, /"assets", "previous"/);

  writeFileSync(join(folder, "mod.js"), "");
  assert.match(call(["info", folder], 2).error, /folder: "mod\.js"\. /);
  rmSync(join(folder, "mod.js"));
  renameSync(join(folder, "assets"), join(home, "elsewhere"));
  symlinkSync(join(home, "elsewhere"), join(folder, "assets"), "junction");
  assert.match(call(["info", folder], 2).error, /folder: "assets"\. /);
});

test("publish refuses piped approval and JSON without --yes", (t) => {
  const { home, env, mod, call } = setup(t);
  const args = [
    "publish",
    mod("feature"),
    "--to",
    "example/fixture/mods/feature",
  ];
  const remote = join(home, "fixture.git");
  const result = spawnSync(process.execPath, [cli, ...args], {
    cwd: home,
    env,
    input: "yes\n",
    encoding: "utf8",
  });
  assert.equal(git(remote, "branch", "--list", "mods/*"), "");
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Nothing was pushed.*--yes/);
  assert.match(call(args, 2).error, /Nothing was pushed.*--yes/);
  assert.equal(git(remote, "branch", "--list", "mods/*"), "");
});

if (process.platform === "darwin" || process.platform === "linux")
  test("publish asks before pushing the exact commit shown in a terminal", async (t) => {
    const { home, env, mod } = setup(t);
    const folder = mod("feature");
    const remote = join(home, "fixture.git");
    const config = join(home, ".gitconfig");
    env.GIT_CONFIG_GLOBAL = config;
    delete env.CI;
    delete env.GIT_COMMITTER_EMAIL;
    delete env.GIT_COMMITTER_NAME;
    const args = [
      "-c",
      `import os, pty, sys
def read(fd):
    data = os.read(fd, 4096)
    if not data:
        raise OSError
    return data
sys.exit(os.waitstatus_to_exitcode(pty.spawn(sys.argv[1:], read)))`,
      process.execPath,
      cli,
      "publish",
      folder,
      "--to",
      "example/fixture/mods/feature",
    ];
    const branches = () => git(remote, "branch", "--list", "mods/*");
    for (const answer of ["no\n", "\n", "maybe\n", "\x03", "\x04", "yes\n"]) {
      writeFileSync(
        config,
        "[user]\nname = Publisher\nemail = publish@example.invalid\n",
      );
      const child = spawn("python3", args, {
        cwd: home,
        env,
        timeout: 30000,
      });
      let output = "";
      let prompt = "";
      child.stderr.on("data", (chunk) => (output += chunk));
      child.stdout.on("data", (chunk) => {
        output += chunk;
        if (!prompt && output.includes("[y/N]")) {
          prompt = output;
          if (answer === "yes\n") {
            writeFileSync(join(folder, "README.md"), "late edit");
            writeFileSync(
              config,
              "[user]\nname = Changed\nemail = changed@example.invalid\n",
            );
          }
          child.stdin.write(answer);
        }
      });
      const [code] = await once(child, "close");
      assert.match(prompt, /GitHub repository: example\/fixture/, output);
      assert.match(prompt, /Commit message: Publish feature v1/);
      assert.match(prompt, /public, anyone can see/);
      for (const name of ["mod.json", "README.md", "changes.patch"])
        assert.ok(prompt.includes("mods/feature/" + name));
      assert.match(prompt, /Author: Fixture <test@example.invalid>/);
      assert.match(prompt, /Committer: Publisher <publish@example.invalid>/);
      if (answer !== "yes\n") {
        assert.equal(code, 2, output);
        assert.match(output, /Nothing was pushed/);
        assert.equal(branches(), "");
      } else {
        assert.equal(code, 0, output);
        const branch = branches();
        assert.match(branch, /^mods\/feature-[a-f0-9]{12}$/);
        assert.ok(prompt.includes(branch));
        assert.equal(
          git(remote, "show", branch + ":mods/feature/README.md"),
          "feature",
        );
        assert.equal(
          git(remote, "show", "-s", "--format=%cn <%ce>", branch),
          "Publisher <publish@example.invalid>",
        );
      }
    }
  });

test("publication dry run and immutable Git reference round trip", (t) => {
  const { home, call, mod, env } = setup(t);
  const remote = join(home, "fixture.git");
  env.GIT_COMMITTER_NAME = "Publisher";
  env.GIT_COMMITTER_EMAIL = "publish@example.invalid";
  const folder = mod("feature"),
    args = ["publish", folder, "--to", "example/fixture/mods/feature"];
  const dry = call([...args, "--dry-run"]);
  assert.equal(dry.files.length, 3);
  assert.equal(git(remote, "branch", "--list", "mods/*"), "");
  assert.equal(dry.author, "Fixture <test@example.invalid>");
  assert.equal(dry.committer, "Publisher <publish@example.invalid>");
  assert.equal(dry.message, "Publish feature v1");
  assert.match(dry.warning, /public, anyone can see/);
  const published = call([...args, "--yes"]);
  assert.equal(dry.digest, published.digest);
  assert.equal(dry.branch, published.branch);
  assert.equal(
    git(remote, "show", "-s", "--format=%an <%ae>%n%cn <%ce>%n%B", dry.branch),
    [dry.author, dry.committer, dry.message].join("\n"),
  );
  assert.equal(published.author, dry.author);
  assert.equal(published.committer, dry.committer);
  assert.equal(published.message, dry.message);
  const { root } = call(["install", "example/fixture"]);
  const result = call(["add", published.ref], 0, root);
  assert.equal(result.mods[0].source, published.ref);
  writeFileSync(join(folder, "secret.txt"), "private");
  call([...args, "--yes"], 2);
});

test("publishing allows app folders named home or users", (t) => {
  const { home, call, mod, repo } = setup(t);
  const target = "app/components/home/page/item.tsx";
  mkdirSync(join(repo, "app/components/home/page"), { recursive: true });
  writeFileSync(join(repo, target), "original\n");
  git(repo, "add", ".");
  const folder = mod("feature", target);
  const patch = join(folder, "changes.patch");
  writeFileSync(
    patch,
    readFileSync(patch, "utf8")
      .replace("@@ -1 +1 @@", "@@ -1 +1,3 @@")
      .replace(
        "+feature\n",
        '+feature\n+import HomePage from "@/components/home/HomePage";\n+import { Card } from "@/components/ui/card";\n',
      ),
  );
  const args = ["publish", folder, "--to", "example/fixture/mods/feature"];
  assert.equal(call([...args, "--dry-run"]).state, "planned");
  const published = call([...args, "--yes"]);
  assert.match(
    git(
      join(home, "fixture.git"),
      "show",
      published.branch + ":mods/feature/changes.patch",
    ),
    /@\/components\/home\/HomePage/,
  );
  writeFileSync(
    patch,
    readFileSync(patch, "utf8").replace(
      "@/components/ui/card",
      "/home/sam/card/x",
    ),
  );
  call([...args, "--dry-run"], 2);
});

test("the publishing check separates app paths from home folders", () => {
  const next = '\nimport { Card } from "@/components/ui/card";\n';
  for (const text of [
    'import HomePage from "@/components/home/HomePage";',
    "import { Row } from '@/features/users/table/Row';",
    'import { Tab } from "./components/home/Tab";',
    'import { Row } from "@/routes/(main)/users/[id]/Row";',
    "See `app/components/home/HomePage.tsx`.",
    '{"file":"src/routes/users/list/index.tsx"}',
    "--- a/app/routes/home/page.tsx",
    "+++ b/app/routes/home/page.tsx",
    "diff --git a/app/users/list/a.tsx b/app/users/list/a.tsx",
  ])
    assert.equal(hasPrivateText(text + next), false, text);
  for (const text of [
    '+const file = "/Users/sam/work/app.ts";',
    "+const file = '/home/sam/work/app.ts';",
    "+/home/sam/work/app.ts",
    "+cat ~/x /Users/sam/work/app.ts",
    "+file:///Users/sam/work/app.ts",
    "+scp server:/home/sam/work/app.ts",
    "+cc -I/home/sam/include/x.h",
    "+cd C:/Users/sam/work",
    '+const file = "C:\\Users\\sam\\work";',
    '+const file = "/Volumes/My Disk/Users/sam/work";',
    '+const file = "/mnt/c/Users/sam/work";',
    '+const file = "../../Users/sam/work";',
    '+const file = "@/components/../../../Users/sam/work";',
    "+curl -d '@/home/sam/work/data.json'",
    "+const file = root + '/home/sam/work';",
    '+import { a } from "@/components/home/A"; // /Users/sam/work/a.ts',
    "+curl -d '@/mnt/c/Users/sam/work/data.json'",
    "+curl -d '@/var/home/sam/work/data.json'",
    '+tar -C / "./System/Volumes/Data/Users/sam/work"',
    "+rsync -av '~/backups/Users/sam/docs' backup:/mnt",
    '+DATA_DIR="~/mnt/home/sam/work"',
    "+Loaded from `src/foo(/Users/sam/work/src/foo.ts)`",
    '+console.log("src/index.ts(/home/sam/work/src/index.ts)");',
    '+console.log("src/index.ts[/home/sam/work/src/index.ts]");',
    '+const file = "./src/$(pwd)/home/sam/work/a.ts";',
    "+const file = `src/foo-/home/sam/work/a.ts`;",
    '+const file = "src/Users/sam/work/a.ts";',
    "--- a/var/home/sam/a.ts",
    '{"main":"lib/home/sam/work/index.js"}',
    '+tar -C /var -cf dump.tar "./lib/lxc/dev/rootfs/home/sam/work"',
    "diff --git a/mnt/c/Users/sam/a.ts b/mnt/c/Users/sam/b.ts",
    "+ghp_" + "a".repeat(24),
    "+-----BEGIN " + "PRIVATE KEY-----",
  ])
    assert.equal(hasPrivateText(text + next), true, text);
  const app = 'import HomePage from "@/components/home/HomePage";\n';
  assert.equal(hasPrivateText(app), false);
  for (const text of [
    'const dir="/Users/sam";',
    'const dir="/home/sam";',
    "const dir='/Users/sam'",
    "const dir=`/home/sam`",
    "HOME=/Users/sam",
    "cd /home/sam",
    "cd C:/Users/sam",
    "file:///Users/sam",
    "/Users/Sam Lee",
    "/Users//sam/work/a.ts",
    "/home//sam/work/a.ts",
    "//home///sam",
    'const dir="/Users//sam";',
    "cd C:/Users//sam",
    '{"dir":"C:\\\\Users\\\\sam"}',
    '{"dir":"\\/home\\/sam\\/work"}',
    "\\\\server\\Users\\sam",
    "file=%2FUsers%2Fsam%2Fwork",
    '{"dir":"\\u002Fhome\\u002Fsam"}',
    'to="/users/settings"',
    'to="/home/overview"',
  ])
    for (const end of ["", "\n", "\r\n", "\nplain text\n"]) {
      assert.equal(hasPrivateText(text + end), true, text);
      assert.equal(hasPrivateText(app + "+" + text + end), true, text);
      assert.equal(hasPrivateText(app + "+" + text + end + app), true, text);
    }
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

test("rollback refuses a linked checkout opened while Git prepares the update", (t) => {
  const { repo, home, mod, call } = setup(t);
  const first = call(["add", mod("first")], 0, repo);
  const review = join(home, "review");
  git(repo, "worktree", "add", "-q", "--detach", review, first.branch);
  const hook = join(rootOf(repo).common, "hooks", "reference-transaction");
  writeFileSync(
    hook,
    `#!/bin/sh
if [ "$1" = prepared ] && grep -q ' refs/heads/${first.branch}$'; then
  unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE
  git -C "$HOME/review" switch -q ${first.branch}
fi
`,
    { mode: 0o755 },
  );
  call(["rollback"], 3, repo);
  rmSync(hook);
  assert.equal(git(review, "branch", "--show-current"), first.branch);
  assert.equal(git(review, "rev-parse", "HEAD"), first.commit);
  assert.equal(git(review, "status", "--porcelain"), "");
  git(review, "switch", "-q", "--detach");
  assert.deepEqual(call(["rollback"], 0, repo).mods, []);
});

test("rollback leaves a review branch alone during rebase and bisect", (t) => {
  const { repo, home, mod, call, env } = setup(t);
  const first = call(["add", mod("first")], 0, repo);
  const review = join(home, "review");
  git(repo, "worktree", "add", "-q", review, first.branch);
  const refused = () => {
    assert.equal(git(review, "branch", "--show-current"), "");
    call(["rollback"], 3, repo);
    assert.equal(git(repo, "rev-parse", first.branch), first.commit);
  };
  git(review, "bisect", "start", "HEAD", "HEAD~2");
  refused();
  git(review, "bisect", "reset");
  const paused = spawnSync("git", ["rebase", "-i", "HEAD~1"], {
    cwd: review,
    env: { ...env, GIT_SEQUENCE_EDITOR: "sed -i.bak 1s/^pick/edit/" },
  });
  assert.equal(paused.status, 0, String(paused.stderr));
  refused();
  git(review, "rebase", "--continue");
  assert.equal(git(review, "branch", "--show-current"), first.branch);
  git(review, "switch", "-q", "--detach");
  assert.deepEqual(call(["rollback"], 0, repo).mods, []);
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
  const { call, repo } = setup(t);
  const args = ["--catalog", resolve("../docs/public/mods/index.json")];
  git(repo, "remote", "add", "origin", "https://github.com/mine/drawing.git");
  const find = ["search", "code window", "--repo", repo, ...args];
  assert.deepEqual(call(find).mods, []);
  git(
    repo,
    "remote",
    "add",
    "upstream",
    "ssh://git@github.com/excalidraw/excalidraw.git",
  );
  assert.deepEqual(
    call(find).mods.map((m) => m.id),
    ["excalidraw-code-window"],
  );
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
    "--yes",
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
  const plan = call(["add", pkg, "--plan"]);
  assert.equal(plan.target, target);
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
    "--yes",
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

test("a Desktop GitHub publication targets its catalog app and keeps the pinned patch on a review branch", (t) => {
  const { home, call, repo, env } = setup(t);
  // Text files captured from Desktop's publishModRepository with a local Git remote.
  const files = JSON.parse(
    readFileSync("tests/fixtures/desktop-publication.json", "utf8"),
  );
  const commitAll = (dir) => {
    git(dir, "add", ".");
    execFileSync("git", ["commit", "-qm", "Grid"], { cwd: dir, env });
    return git(dir, "rev-parse", "HEAD");
  };
  const source = join(home, "grid.git");
  mkdirSync(source);
  git(source, "init", "-q", "-b", "main");
  function publish(contents) {
    for (const [name, value] of Object.entries(contents))
      writeFileSync(
        join(source, name),
        typeof value === "string" ? value : JSON.stringify(value),
      );
    return commitAll(source);
  }
  const commit = publish(files);
  const url = "https://github.com/example/grid";
  const pinned = url + "/tree/" + commit;
  const info = call(["info", url]).mod;
  assert.equal(info.url, pinned);
  const blob = url + "/blob/" + commit + "/mod.t3mod.json";
  assert.deepEqual(call(["info", blob]).mod, info);
  assert.equal(info.id, "ba56879bc60b");
  assert.equal(info.target.repo, "excalidraw/excalidraw");
  assert.equal(info.digest, hash(files["change.patch"]));
  const file = "packages/excalidraw/fixture.ts";
  mkdirSync(join(repo, "packages/excalidraw"), { recursive: true });
  writeFileSync(join(repo, file), "export const grid = false;\n");
  commitAll(repo);
  git(
    repo,
    "remote",
    "add",
    "origin",
    "https://github.com/example/fixture.git",
  );
  const add = ["add", pinned, "--repo", repo];
  assert.match(call(add, 2).error, /targets excalidraw\/excalidraw/);
  git(
    repo,
    "remote",
    "set-url",
    "origin",
    "https://github.com/excalidraw/excalidraw.git",
  );
  const plan = call([...add, "--plan"]);
  assert.equal(plan.steps[0].verifiedBase, false);
  assert.equal(plan.steps[0].source, "example/grid@" + commit);
  const result = call(add);
  assert.equal(
    git(repo, "show", result.branch + ":" + file),
    "export const grid = true;",
  );
  assert.equal(git(repo, "status", "--short"), "");
  call(["rollback", "--repo", repo]);
  assert.equal(
    git(repo, "show", result.branch + ":" + file),
    "export const grid = false;",
  );

  const desktop = join(
    env.T3CODE_HOME,
    "userdata/launcher-packages/excalidraw",
  );
  mkdirSync(desktop, { recursive: true });
  writeFileSync(
    join(desktop, "installed.json"),
    JSON.stringify({ checkedAt: 123, sha256: "a".repeat(64), version: "1" }),
  );
  assert.match(call(["add", pinned], 2).error, /Desktop owns this app/);
  assert.deepEqual(readdirSync(desktop), ["installed.json"]);

  const mod = files["mod.t3mod.json"];
  const unsafe = mod.patch.replaceAll(file, ".git/config");
  for (const [changes, error] of [
    [{ "change.patch": mod.patch + " " }, /does not match/],
    [{ "mod.t3mod.json": { ...mod, base: "f".repeat(40) } }, /does not match/],
    [
      {
        "agent-native.json": {
          ...files["agent-native.json"],
          patch: "../change.patch",
        },
      },
      /Desktop/,
    ],
    [
      { "mod.t3mod.json": { ...mod, patch: unsafe }, "change.patch": unsafe },
      /Unsafe path/,
    ],
    [{ "mod.json": "{}" }, /Missing changes.patch/],
  ]) {
    publish({ ...files, ...changes });
    assert.match(call(["info", url], 2).error, error);
  }
});

test("the inventory finds old custom installs and targets one live stack across CLI and Desktop name collisions", (t) => {
  const { home, call, mod, env } = setup(t);
  const dir = join(home, "custom");
  const { root } = call(["install", "example/fixture", "--dir", dir]);
  const target = ["--repo", "fixture"];
  const applied = call(["add", mod("first"), ...target], 0, dir);
  assert.equal(applied.root, root);
  assert.equal(call(["list", ...target], 0, dir).commit, applied.commit);
  const desktop = join(env.T3CODE_HOME, "userdata/launcher-packages/fixture");
  mkdirSync(desktop, { recursive: true });
  const meta = join(desktop, "installed.json");
  writeFileSync(
    meta,
    JSON.stringify({ checkedAt: 123, sha256: "a".repeat(64), version: "1" }),
  );
  assert.deepEqual(
    call(["list", "--apps"], 0, root).apps.map((a) => a.root),
    [root, desktop],
  );
  assert.equal(call(["status", "--repo", "desktop:fixture"]).root, desktop);
  call(["open", "fixture"], 3);
  call(["add", mod("another")], 3);
  call(["remove", "first", ...target], 3, dir);
  assert.equal(
    call(["status", ...target, "--dir", dir]).commit,
    applied.commit,
  );
  assert.deepEqual(call(["remove", "first", ...target, "--dir", dir]).mods, []);
  assert.equal(readdirSync(join(home, ".agent-native/mods/apps")).length, 1);
  assert.deepEqual(readdirSync(desktop), ["installed.json"]);
});

test("a scoped rollback cannot fall back to another checkout", (t) => {
  const { home, call, mod } = setup(t);
  const first = join(home, "first");
  const second = join(home, "second");
  const install = (dir) =>
    call(["install", "example/fixture", "--dir", dir]).root;
  const here = install(first);
  const there = install(second);
  const ref = mod("blue");
  const applied = call(["add", ref, "--dir", first]);
  const other = call(["add", ref, "--dir", second]);
  const scope = ["--dir", second];
  call(["rollback", ...scope], 2, here);
  call(["remove", "blue", "--repo", ".", ...scope], 2, here);
  assert.equal(call(["status"], 0, here).commit, applied.commit);
  assert.equal(call(["status"], 0, there).commit, other.commit);
  assert.deepEqual(
    call(["status", ...scope], 0, here).apps.map((a) => a.root),
    [there],
  );
  call(["rollback", "--repo", "fixture", ...scope], 0, here);
  assert.deepEqual(call(["status"], 0, there).mods, []);
  assert.equal(call(["status"], 0, here).commit, applied.commit);
});

test("add refuses ambiguous installs, mixed metadata and changed origins before opening a transaction", (t) => {
  const { home, call, mod, repo } = setup(t);
  const ref = mod("first");
  const add = ["add", ref];
  const dir = join(home, "custom");
  const { root } = call(["install", "example/fixture", "--dir", dir]);
  const other = call([
    "install",
    "example/fixture",
    "--dir",
    join(home, "second"),
  ]);
  call(add, 3, root);
  assert.equal(call([...add, "--dir", dir, "--plan"]).target, root);
  assert.equal(
    call([...add, "--repo", other.root, "--plan"]).target,
    other.root,
  );
  const second = mod("second-mod");
  const file = join(second, "mod.json");
  const manifest = JSON.parse(readFileSync(file));
  writeFileSync(file, JSON.stringify({ ...manifest, app: "different" }));
  call([...add, second, "--dir", dir], 2);
  git(
    root,
    "remote",
    "set-url",
    "origin",
    "https://github.com/another/fixture.git",
  );
  call([...add, "--dir", dir], 2, repo);
  assert.equal(call(["status"], 0, root).published, false);
  assert.equal(call(["status"], 0, other.root).published, false);
});

test("an explicit fork uses its GitHub upstream and leaves local work and other installs alone", (t) => {
  const { call, mod, repo, env } = setup(t);
  const ref = mod("color");
  const second = mod("other");
  const manifest = join(second, "mod.json");
  const other = JSON.parse(readFileSync(manifest));
  other.target.repo = "mine/fork";
  writeFileSync(manifest, JSON.stringify(other));
  const { root } = call(["install", "example/fixture"]);
  git(repo, "remote", "add", "origin", "https://github.com/mine/fork.git");
  git(repo, "remote", "add", "upstream", "git@github.com:Example/Fixture.git");
  writeFileSync(join(repo, "README.md"), "custom\n");
  git(repo, "add", "README.md");
  execFileSync("git", ["commit", "-qm", "My fork"], { cwd: repo, env });
  const head = git(repo, "rev-parse", "HEAD");
  const item = join(repo, "item.txt");
  writeFileSync(item, "staged\n");
  git(repo, "add", "item.txt");
  writeFileSync(item, "working\n");
  writeFileSync(join(repo, "personal"), "private");
  const index = git(repo, "write-tree");
  const local = (...args) => call([...args, "--repo", repo]);
  assert.equal(call(["add", ref, "--plan"], 0, repo).target, root);
  assert.equal(local("add", ref, "--plan").target, repo);
  const applied = local("add", ref);
  assert.equal(local("status").repo, "example/fixture");
  assert.match(
    call(["add", second, "--repo", repo], 2).error,
    /Existing mods target/,
  );
  assert.equal(local("status").commit, applied.commit);
  assert.equal(git(repo, "show", applied.branch + ":item.txt"), "color");
  assert.equal(git(repo, "show", applied.branch + ":README.md"), "custom");
  assert.equal(
    local("rollback").commit,
    git(repo, "rev-parse", applied.branch),
  );
  assert.equal(git(repo, "show", applied.branch + ":item.txt"), "original");
  assert.equal(git(repo, "rev-parse", "HEAD"), head);
  assert.equal(git(repo, "branch", "--show-current"), "main");
  assert.equal(git(repo, "write-tree"), index);
  assert.equal(readFileSync(item, "utf8"), "working\n");
  assert.equal(readFileSync(join(repo, "personal"), "utf8"), "private");
  assert.equal(call(["status"], 0, root).published, false);
});

test("a folder, lookalike or managed install cannot impersonate a matching fork", (t) => {
  const { home, call, mod, repo } = setup(t);
  const add = ["add", mod("color"), "--repo"];
  assert.match(call([...add, home], 1).error, /not a git repository/);
  git(
    repo,
    "remote",
    "add",
    "origin",
    "https://example.invalid/example/fixture.git",
  );
  git(
    repo,
    "remote",
    "add",
    "backup",
    "https://github.com/example/fixture.git",
  );
  git(
    repo,
    "remote",
    "add",
    "upstream",
    "https://github.com/another/fixture.git",
  );
  call([...add, repo], 2);
  assert.equal(existsSync(join(repo, ".git/agent-native")), false);
  const { root } = call(["install", "example/fixture"]);
  git(root, "remote", "rename", "origin", "upstream");
  git(root, "remote", "add", "origin", "https://github.com/mine/fork.git");
  call([...add, root], 2);
  assert.equal(call(["status"], 0, root).published, false);
});

test("Desktop source and project discovery follows the saved edition without executing its commands", (t) => {
  const { home, call, base, env } = setup(t);
  env.T3CODE_HOME = join(home, "isolated");
  const parent = join(env.T3CODE_HOME, "userdata/launcher-packages");
  const dir = join(parent, "editor-source/excalidraw");
  const root = join(dir, "workspace-abc123");
  mkdirSync(root, { recursive: true });
  git(root, "init", "-q");
  const active = {
    id: "workspace-abc123",
    revision: base,
    basePatchDigest: "a".repeat(64),
  };
  const saved = { id: "edition-def456", digest: "b".repeat(64) };
  mkdirSync(join(dir, saved.id));
  const id = "excalidraw:" + "c".repeat(64);
  writeFileSync(
    join(dir, saved.id, "adapted.json"),
    JSON.stringify([{ id, patch: "private" }]),
  );
  const file = join(dir, "editions.json");
  writeFileSync(
    file,
    JSON.stringify({ active, saved, reviewedUndo: ["removed"] }),
  );
  const project = join(parent, "projects/app-" + "1".repeat(24));
  mkdirSync(join(project, "workspace"), { recursive: true });
  const projectFile = join(project, "editions.json");
  writeFileSync(projectFile, JSON.stringify({ updatedAt: 12 }));
  assert.equal(call(["list"]).apps.length, 1);
  const projectId = "v" + "2".repeat(24);
  mkdirSync(join(project, projectId));
  writeFileSync(
    projectFile,
    JSON.stringify({
      updatedAt: 12,
      displayName: "My project",
      saved: { id: projectId, digest: "d".repeat(64) },
    }),
  );
  mkdirSync(join(parent, "usage"));
  const lastOpenedAt = new Date().toISOString();
  writeFileSync(
    join(parent, "usage/excalidraw.json"),
    JSON.stringify({ lastOpenedAt }),
  );
  assert.equal(call(["list"]).apps.length, 2);
  const target = ["--repo", "excalidraw"];
  const state = call(["status", ...target]);
  assert.equal(state.root, root);
  assert.equal(state.lastOpenedAt, lastOpenedAt);
  assert.deepEqual(state.mods, [{ id }]);
  const catalog = ["--catalog", resolve("../docs/public/mods/index.json")];
  const review = call(["add", "excalidraw-code", ...target, ...catalog]);
  assert.deepEqual(call(["add", "excalidraw-code", ...catalog]), review);
  assert.equal(review.state, "requires_desktop");
  assert.equal(
    review.url,
    "agentnative-app://store/mod/excalidraw-code-window",
  );
  call(["add", "mail-priority-inbox", ...target, ...catalog], 2);
  call(["open", "excalidraw"], 2);
  call(["rollback", ...target], 2);
  call(["remove", "first", "--repo", root], 2);
  assert.equal(existsSync(join(root, ".git/agent-native")), false);
  assert.equal(existsSync(join(home, ".agent-native/mods/apps")), false);
  writeFileSync(
    file,
    JSON.stringify({ active: { ...active, id: "../outside" } }),
  );
  call(["status", ...target], 2);
  assert.equal(call(["list", "--apps"]).warnings.length, 1);
});

test("both commands explain the Node requirement before loading the CLI", () => {
  for (const entry of [cli, resolve("../an-mod/cli.js")]) {
    for (const version of ["18.19.0", "22.17.1", "22.18.0"]) {
      const preload = `
        import { registerHooks } from "node:module";
        Object.defineProperty(process.versions, "node", { value: "${version}" });
        registerHooks({
          resolve(id, context, next) {
            if (id === "./index.ts" && "${version}" !== "22.18.0") throw Error("Loaded CLI too early");
            return next(id === "@agent-native/mod/cli" ? ${JSON.stringify(pathToFileURL(cli).href)} : id, context);
          }
        });
      `;
      const result = spawnSync(
        process.execPath,
        [
          "--import",
          "data:text/javascript," + encodeURIComponent(preload),
          entry,
          "--help",
        ],
        { encoding: "utf8" },
      );
      if (version === "22.18.0") {
        assert.equal(result.status, 0, result.stderr);
        assert.match(result.stdout, /an-mod/);
      } else {
        assert.equal(result.status, 1);
        assert.ok(result.stderr.includes("Node.js 22.18.0 or newer"));
        assert.ok(result.stderr.includes(version));
        assert.equal(result.stdout, "");
      }
    }
  }
});

test("Excalidraw verifies a scoped runtime before setup and reuses the checkout on retry", (t) => {
  if (
    !["darwin", "linux"].includes(process.platform) ||
    !["arm64", "x64"].includes(process.arch)
  )
    return t.skip("automatic runtime selection is unavailable here");
  const { home, repo, env, call } = setup(t);
  writeFileSync(join(repo, "yarn.lock"), "");
  writeFileSync(
    join(repo, "package.json"),
    JSON.stringify({
      scripts: { start: "node start.js" },
      engines: { node: "18.0.0 - 22.x.x" },
      packageManager: "yarn@1.22.22",
    }),
  );
  git(repo, "add", ".");
  git(
    repo,
    "-c",
    "user.email=test@example.invalid",
    "-c",
    "user.name=Fixture",
    "commit",
    "-qm",
    "App",
  );
  const base = git(repo, "rev-parse", "HEAD");
  git(home, "clone", "-q", "--bare", repo, "excalidraw.git");
  env.GIT_CONFIG_VALUE_0 = "https://github.com/excalidraw/";
  const catalog = join(home, "index.json");
  writeFileSync(
    catalog,
    JSON.stringify({
      schemaVersion: 1,
      desktop: base,
      mods: [],
      apps: [
        {
          id: "excalidraw",
          name: "Excalidraw",
          repo: "excalidraw/excalidraw",
          base,
        },
      ],
    }),
  );
  const bin = join(home, "runtime");
  mkdirSync(bin);
  function script(path, body) {
    writeFileSync(path, "#!/bin/sh\nset -eu\n" + body + "\n", { mode: 0o755 });
  }
  env.PATH = home + ":/usr/bin:/bin";
  script(join(home, "node"), "echo v26.0.0");
  script(join(home, "npm"), 'echo "$HOME/runtime:$PATH"');
  script(join(bin, "node"), "echo v24.0.0");
  script(
    join(bin, "yarn"),
    `
    if [ "$1" = --version ]; then echo 1.22.22; exit; fi
    echo "$1 $(node --version)" >> "$HOME/calls"
    if [ "$1" = install ]; then mkdir node_modules; fi`,
  );
  const failed = call(["install", "excalidraw", "--catalog", catalog], 1);
  assert.match(failed.error, /Node 22.*open excalidraw/);
  const log = join(home, "calls");
  assert.ok(!existsSync(log));
  script(join(bin, "node"), "echo v22.24.0");
  const open = ["open", "excalidraw", "--foreground"];
  call(open);
  script(join(home, "npm"), "exit 1");
  env.PATH = bin + ":" + env.PATH;
  call(open);
  assert.equal(
    readFileSync(log, "utf8"),
    "install v22.24.0\nrun v22.24.0\nrun v22.24.0\n",
  );
  env.PATH = home + ":/usr/bin:/bin";
  script(join(home, "npm"), 'echo "$HOME/runtime:$PATH"');
  const parent = join(home, "apps here");
  const skipped = call([
    "install",
    "excalidraw",
    "--catalog",
    catalog,
    "--no-setup",
    "--dir",
    parent,
  ]);
  assert.equal(skipped.prepared, false);
  assert.equal(skipped.next, `npx an-mod open excalidraw --dir '${parent}'`);
  assert.equal(
    readFileSync(log, "utf8"),
    "install v22.24.0\nrun v22.24.0\nrun v22.24.0\n",
  );
  call([...open, "--dir", parent]);
  assert.ok(
    readFileSync(log, "utf8").endsWith("install v22.24.0\nrun v22.24.0\n"),
  );
});

function writeFixtureCatalog(catalog, base, commit) {
  writeFileSync(
    catalog,
    JSON.stringify({
      schemaVersion: 1,
      desktop: base,
      apps: [
        {
          id: "fixture",
          name: "Fixture",
          repo: "example/fixture",
          base: commit,
        },
      ],
      mods: [],
    }),
  );
}

test("update checks close stalled Git transports and recheck edits before reporting", async (t) => {
  const { home, call, env, base } = setup(t);
  const { root } = call(["install", "example/fixture"]);
  const catalog = join(home, "index.json");
  writeFixtureCatalog(catalog, base, "b".repeat(40));
  const args = ["update", "--check", "--catalog", catalog];
  const server = createServer();
  t.after(() => server.close());
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const modes = ["timeout", "edit", "switch origin"];
  const origin = git(root, "config", "remote.origin.url");
  const decoy = "https://github.com/other/fixture.git";
  // On Windows child.kill forcibly terminates Node without delivering SIGINT.
  if (process.platform !== "win32") modes.unshift("interrupt");
  for (const mode of modes) {
    await t.test(mode, { timeout: 15000 }, async (t) => {
      const probe = spawn(process.execPath, [cli, ...args, "--json"], {
        cwd: home,
        env: {
          ...env,
          GIT_ALLOW_PROTOCOL: "http",
          GIT_CONFIG_KEY_0:
            "url.http://127.0.0.1:" + server.address().port + "/.insteadOf",
          no_proxy: "127.0.0.1",
        },
      });
      t.after(() => probe.kill());
      let output = "";
      probe.stdout.on("data", (chunk) => (output += chunk));
      const exited = once(probe, "close");
      const [request, response] = await once(server, "request", {
        signal: t.signal,
      });
      t.after(() => request.socket.destroy());
      const closed = once(request.socket, "close");
      const draft = join(root, "draft");
      if (mode === "edit" || mode === "switch origin") {
        if (mode === "edit") writeFileSync(draft, "keep");
        else git(root, "remote", "set-url", "origin", decoy);
        server.once("request", (_, res) => res.end("ref: refs/heads/main\n"));
        response.end(base + "\trefs/heads/main\n");
      }
      if (mode === "interrupt") probe.kill("SIGINT");
      const [code] = await exited;
      if (mode === "interrupt") assert.notEqual(code, 0);
      else {
        assert.equal(code, 0);
        const report = JSON.parse(output).reports[0];
        if (mode === "switch origin") {
          assert.equal(report.skipped, "origin changed");
          assert.equal(git(root, "config", "remote.origin.url"), decoy);
          git(root, "remote", "set-url", "origin", origin);
        } else
          assert.equal(report.skipped, mode === "edit" ? "dirty" : "offline");
        assert.equal(report.next, undefined);
        if (mode === "edit") {
          assert.equal(readFileSync(draft, "utf8"), "keep");
          rmSync(draft);
        }
      }
      await closed;
      assert.equal(call(args).reports[0].upstream, true);
    });
  }
});

test("only successful launches including a copied shortcut mark use, and schedules ignore idle apps before loading the catalog", (t) => {
  const { home, call, base, env } = setup(t, true);
  const app = call(["install", "example/fixture"]);
  const folder = join(home, ".agent-native/mods");
  const file = join(folder, "apps", readdirSync(join(folder, "apps"))[0]);
  const registry = () => JSON.parse(readFileSync(file, "utf8"));
  const save = (value) => writeFileSync(file, JSON.stringify(value));
  const catalog = join(home, "index.json");
  const manual = ["update", "--check", "--catalog", catalog];
  function scheduled() {
    writeFileSync(
      join(folder, "updates.json"),
      JSON.stringify({ enabled: true, next: new Date(0).toISOString() }),
    );
    return call([...manual, "--scheduled"]).reports;
  }
  const original = registry();
  for (const lastOpenedAt of [
    undefined,
    "invalid",
    new Date(Date.now() - 31 * 86400000).toISOString(),
    new Date(Date.now() + 86400000).toISOString(),
  ]) {
    save({ ...original, lastOpenedAt });
    assert.deepEqual(scheduled(), []);
  }
  const pin = (commit) => writeFixtureCatalog(catalog, base, commit);
  pin("b".repeat(40));
  assert.equal(call(manual).reports[0].upstream, true);
  save({ ...original, launch: ["npm", "run", "start", "--unsafe"] });
  call(["open", "fixture"], 2);
  assert.equal(registry().lastOpenedAt, undefined);
  save(original);
  const entry = join(app.root, "start.js");
  const source = readFileSync(entry, "utf8");
  for (const flags of [["--foreground"], []]) {
    // A slow foreground launcher can still fail after the background startup window.
    writeFileSync(
      entry,
      flags.length
        ? "setTimeout(() => process.exit(1), 2100)"
        : "process.exit(1)",
    );
    assert.match(call(["open", "fixture", ...flags], 1).error, /exited with 1/);
    assert.equal(registry().lastOpenedAt, undefined);
    assert.deepEqual(scheduled(), []);
  }
  writeFileSync(entry, source);
  const result = call(["open", "fixture", "--foreground"]);
  assert.equal(readFileSync(join(home, "ran"), "utf8"), app.root);
  assert.equal(registry().lastOpenedAt, result.lastOpenedAt);
  assert.match(scheduled()[0].next, /Updates available/);
  const status = () =>
    call([
      "status",
      "--repo",
      "fixture",
      "--dir",
      join(home, ".agent-native/apps"),
    ]);
  assert.match(status().next, /Updates available/);
  const origin = join(home, "fixture.git");
  renameSync(origin, origin + ".away");
  assert.equal(scheduled()[0].skipped, "offline");
  assert.equal(status().next, undefined);
  renameSync(origin + ".away", origin);
  assert.match(call(manual).reports[0].next, /Updates available/);
  assert.match(status().next, /Updates available/);
  assert.equal(registry().lastOpenedAt, result.lastOpenedAt);
  const dirty = join(app.root, "dirty");
  writeFileSync(dirty, "keep");
  assert.equal(scheduled()[0].skipped, "dirty");
  assert.equal(readFileSync(dirty, "utf8"), "keep");
  assert.equal(status().next, undefined);
  rmSync(dirty);
  pin(base);
  assert.equal(scheduled()[0].next, undefined);
  assert.equal(git(app.root, "rev-parse", "HEAD"), base);
  save(original);
  const bundle = shortcut(app, "add", join(home, "Applications"));
  execFileSync(join(bundle, "Contents/MacOS/launch"), [], { env });
  assert.ok(Date.parse(registry().lastOpenedAt));
});

test("catalog drift follows Store receipts and the current published commit", (t) => {
  const { home, base, mod, call, repo } = setup(t);
  const parent = join(home, "custom apps");
  const { root } = call(["install", "example/fixture", "--dir", parent]);
  const folder = mod("color");
  const objects = join(home, ".agent-native/mods/objects");
  mkdirSync(objects, { recursive: true });
  function cache(file) {
    const data = readFileSync(join(folder, file));
    const key = hash(data);
    writeFileSync(join(objects, key), data);
    return key;
  }
  const patch = cache("changes.patch");
  const source = {
    id: "color",
    base,
    version: 1,
    manifest: cache("mod.json"),
    patch,
    identity: patch,
  };
  const catalog = join(home, "index.json");
  const args = ["--catalog", catalog];
  const inspect = () => call(["update", "--check", ...args]).reports[0];
  function publish() {
    writeFileSync(
      catalog,
      JSON.stringify({
        schemaVersion: 1,
        desktop: base,
        apps: [
          { id: "fixture", name: "Fixture", repo: "example/fixture", base },
        ],
        mods: [
          {
            app: "fixture",
            id: "fixture-color",
            title: "Color",
            summary: "Change color",
            source,
          },
        ],
      }),
    );
  }
  publish();
  const add = ["add", "fixture-color", ...args];
  git(
    repo,
    "remote",
    "add",
    "origin",
    "https://github.com/example/unrelated.git",
  );
  assert.equal(call([...add, "--plan"], 0, repo).target, root);
  call([...add, "--repo", repo], 2);
  call([...add, "--dir", join(home, "missing")], 2, root);
  assert.equal(existsSync(join(repo, ".git/agent-native")), false);
  assert.equal(call(add, 0, repo).root, root);
  assert.equal(existsSync(join(repo, ".git/agent-native")), false);
  assert.equal(inspect().next, undefined);
  source.patch = "f".repeat(64);
  publish();
  writeFileSync(
    join(home, ".agent-native/mods/updates.json"),
    JSON.stringify({ enabled: true }),
  );
  assert.match(inspect().next, /npx an-mod info color/);
  const origin = git(root, "config", "remote.origin.url");
  const notice = () => call(["status"], 0, root).next;
  assert.match(notice(), /npx an-mod info color/);
  git(root, "config", "--unset-all", "remote.origin.url");
  assert.equal(notice(), undefined);
  git(
    root,
    "config",
    "remote.origin.url",
    "https://github.com/other/fixture.git",
  );
  assert.equal(notice(), undefined);
  const mismatch = inspect();
  assert.equal(mismatch.upstream, "unverified");
  assert.deepEqual(mismatch.mods, []);
  assert.equal(mismatch.next, undefined);
  git(root, "remote", "set-url", "origin", origin);
  assert.match(inspect().next, /npx an-mod info color/);
  call(["remove", "color"], 0, root);
  assert.equal(call(["status"], 0, root).next, undefined);
  call(["add", folder], 0, root);
  assert.deepEqual(inspect().mods, []);
});

test("skills setup distinguishes cancellation, exclusions and completed installs", (t) => {
  if (process.platform === "win32") return t.skip("Uses a POSIX npx fixture");
  const { home, env, call } = setup(t);
  const npx = join(home, "npx");
  env.PATH = home + ":" + env.PATH;
  writeFileSync(npx, "#!/bin/sh\necho 'Installation cancelled'\n", {
    mode: 0o755,
  });
  const args = ["skills", "install", "--agent", "codex"];
  const result = spawnSync(process.execPath, [cli, ...args], {
    cwd: home,
    env,
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, "Installation cancelled\n");
  assert.equal(call(args, 2).state, "invalid");
  writeFileSync(npx, "#!/bin/sh\nexit 1\n");
  const install = [...args, "--yes"];
  assert.equal(call(install, 1).state, "error");

  const names = [
    "an-mod",
    "an-install",
    "an-mod-add",
    "an-mod-search",
    "an-mod-publish",
    "an-mod-publish-app",
  ];
  const report = names.map((name) => ({
    name,
    status: "installed",
    agents: ["Codex"],
  }));
  const reply = () =>
    writeFileSync(npx, `#!/bin/sh\necho '${JSON.stringify(report)}'\n`);
  reply();
  assert.deepEqual(call(install).skills, names);
  report[4] = { name: "an-mod-publish", status: "skipped" };
  reply();
  const partial = call(install, 1);
  assert.equal(partial.state, "error");
  assert.deepEqual(partial.missing, ["an-mod-publish"]);
  assert.deepEqual(
    partial.skills,
    names.filter((name) => name !== "an-mod-publish"),
  );
  report[4] = { name: "an-mod-publish", status: "installed", agents: [] };
  reply();
  assert.deepEqual(call(install, 1).missing, ["an-mod-publish"]);
});

test("app and mod command installs, runs and reopens the same branch while the catalog moves", (t) => {
  const { home, env, mod, base } = setup(t, true);
  const dir = mod("custom");
  const patch = readFileSync(join(dir, "changes.patch"), "utf8");
  const manifest = readFileSync(join(dir, "mod.json"), "utf8");
  const app = { id: "fixture", name: "Fixture", repo: "example/fixture", base };
  const item = {
    app: "fixture",
    id: "custom",
    title: "Custom",
    summary: "Change item",
    status: "source",
    source: {
      id: "custom",
      base,
      version: 1,
      patch: hash(patch),
      identity: hash(patch),
      manifest: hash(manifest),
    },
  };
  const src = join(home, "packages/mods/src");
  cpSync("src", src, { recursive: true });
  const catalog = join(home, "packages/docs/public/mods");
  mkdirSync(catalog, { recursive: true });
  writeFileSync(
    join(catalog, "index.json"),
    JSON.stringify({
      schemaVersion: 1,
      repository: "BuilderIO/agent-native",
      apps: [app, { ...app, id: "other" }],
      mods: [item],
    }),
  );
  const objects = join(home, ".agent-native/mods/objects");
  mkdirSync(objects, { recursive: true });
  for (const text of [manifest, patch])
    writeFileSync(join(objects, hash(text)), text);
  const run = (id, flags = [], status = 0) => {
    const result = spawnSync(
      process.execPath,
      [
        join(src, "cli.ts"),
        id,
        "custom",
        "--json",
        "--foreground",
        "--yes",
        ...flags,
      ],
      {
        env: {
          ...env,
          AGENT_NATIVE_MODS_CATALOG: join(catalog, "index.json"),
          npm_config_offline: "true",
        },
        cwd: home,
        encoding: "utf8",
      },
    );
    assert.equal(result.status, status, result.stderr + result.stdout);
    return JSON.parse(result.stdout);
  };
  assert.match(run("other", [], 2).error, /Mod targets/);
  assert.equal(run("fixture", ["--plan"]).installed, false);
  assert.equal(existsSync(join(home, ".agent-native/apps/fixture")), false);
  const first = run("fixture");
  assert.equal(first.state, "closed");
  assert.equal(readFileSync(join(home, "ran"), "utf8"), first.cwd);
  assert.equal(readFileSync(join(first.cwd, "item.txt"), "utf8"), "custom\n");
  assert.equal(
    readFileSync(join(first.root, "item.txt"), "utf8"),
    "original\n",
  );
  const repeat = run("fixture");
  assert.equal(repeat.commit, first.commit);
  assert.equal(repeat.next, undefined);

  // The Store moves to a new version while the reviewed one is installed.
  const newer = patch.replace("+custom", "+newer custom");
  const text = JSON.stringify({ ...JSON.parse(manifest), version: 2 });
  for (const content of [newer, text])
    writeFileSync(join(objects, hash(content)), content);
  const publish = (source, target = {}) =>
    writeFileSync(
      join(catalog, "index.json"),
      JSON.stringify({
        schemaVersion: 1,
        repository: "BuilderIO/agent-native",
        apps: [
          { ...app, ...target },
          { ...app, id: "other" },
        ],
        mods: [{ ...item, source }],
      }),
    );
  publish({
    ...item.source,
    version: 2,
    patch: hash(newer),
    identity: hash(newer),
    manifest: hash(text),
  });
  const kept = run("fixture");
  assert.equal(kept.commit, first.commit);
  assert.match(kept.next, /Your installed version stays/);
  const root = ["--repo", first.root, "--json"];
  execFileSync(
    process.execPath,
    [join(src, "cli.ts"), "remove", "custom", ...root],
    {
      env,
      cwd: home,
    },
  );
  const upgraded = run("fixture");
  assert.equal(
    readFileSync(join(upgraded.cwd, "item.txt"), "utf8"),
    "newer custom\n",
  );
  // Reverting the listing leaves the installed version alone too.
  publish(item.source);
  assert.equal(run("fixture").commit, upgraded.commit);
  execFileSync(
    process.execPath,
    [join(src, "cli.ts"), "remove", "custom", ...root],
    {
      env,
      cwd: home,
    },
  );
  assert.equal(
    readFileSync(join(run("fixture").cwd, "item.txt"), "utf8"),
    "custom\n",
  );

  const clone = join(home, "my clone");
  git(home, "clone", "-q", join(home, "fixture.git"), clone);
  const select = ["--repo", clone];
  assert.match(run("fixture", select, 2).error, /matching GitHub/);
  git(
    clone,
    "remote",
    "add",
    "upstream",
    "https://github.com/example/fixture.git",
  );
  assert.equal(run("fixture", [...select, "--plan"]).root, clone);
  assert.equal(run("fixture", ["--plan"]).root, first.root);
  writeFileSync(join(clone, "item.txt"), "their own change\n");
  git(
    clone,
    "-c",
    "user.email=a@b.invalid",
    "-c",
    "user.name=A",
    "commit",
    "-qam",
    "Own",
  );
  assert.equal(
    run("fixture", select, 4).skill,
    "/an-mod fixture custom --repo " + clone,
  );
  git(clone, "reset", "-q", "--hard", "HEAD~1");
  const dirtyPackage = JSON.stringify({ scripts: { dev: "uncommitted" } });
  writeFileSync(join(clone, "package.json"), dirtyPackage);
  const custom = run("fixture", select);
  assert.equal(custom.root, clone);
  assert.equal(readFileSync(join(home, "ran"), "utf8"), custom.cwd);
  assert.equal(readFileSync(join(custom.cwd, "item.txt"), "utf8"), "custom\n");
  assert.equal(readFileSync(join(clone, "package.json"), "utf8"), dirtyPackage);
  assert.equal(
    run("fixture", ["--dir", join(home, ".agent-native/apps")]).root,
    first.root,
  );
  assert.equal(run("fixture").cwd, custom.cwd);
  git(clone, "remote", "remove", "upstream");
  assert.match(run("fixture", [], 3).error, /Saved Fixture checkout/);
  renameSync(clone, join(home, "moved"));
  assert.match(run("fixture", ["--plan"], 3).error, /--repo/);
});

function mockRust(home, env) {
  env.PATH = home + ":/usr/bin:/bin";
  for (const tool of ["rustc", "cargo"])
    writeFileSync(join(home, tool), "#!/bin/sh\necho " + tool + " 1.95.0\n", {
      mode: 0o755,
    });
}

test("PhotoCraft waits for a successful Cargo build and opens the reported executable", (t) => {
  if (process.platform === "win32") return t.skip("Uses a POSIX Cargo fixture");
  const { home, env, call, repo, base } = setup(t);
  git(home, "clone", "-q", "--bare", repo, "photocraft.git");
  env.GIT_CONFIG_VALUE_0 = "https://github.com/storytold/";
  mockRust(home, env);
  const app = call(["install", "storytold/photocraft@" + base]);
  const cargo = join(home, "cargo");
  const binary = join(home, "PhotoCraft binary");
  env.PATH = home + ":" + env.PATH;
  writeFileSync(binary, '#!/bin/sh\npwd > "$HOME/ran"\n', { mode: 0o755 });
  const artifact = JSON.stringify({
    reason: "compiler-artifact",
    target: { name: "photocraft", kind: ["bin"] },
    executable: binary,
  });
  writeFileSync(
    cargo,
    `#!/bin/sh
[ "$1" = --version ] && exit 0
[ "$*" = "build --release --locked -p photocraft --message-format=json-render-diagnostics" ] || exit 2
echo '${artifact}'
exit "$BUILD_STATUS"
`,
    { mode: 0o755 },
  );
  env.BUILD_STATUS = "1";
  assert.match(call(["open", "photocraft"], 1).error, /failed to build/);
  assert.equal(existsSync(join(home, "ran")), false);
  env.BUILD_STATUS = "0";
  assert.equal(call(["open", "photocraft", "--foreground"]).state, "closed");
  assert.equal(readFileSync(join(home, "ran"), "utf8").trim(), app.root);
});

test("native package launches pin the repository and revision before installing", (t) => {
  const { home, call, mod } = setup(t);
  const folder = mod("canvas");
  const path = join(folder, "mod.json");
  const manifest = JSON.parse(readFileSync(path, "utf8"));
  manifest.app = "vscode";
  manifest.target.repo = "microsoft/vscode";
  writeFileSync(path, JSON.stringify(manifest));
  const args = ["vscode", folder, "--plan"];
  const plan = call(args);
  assert.equal(plan.appRevision, "5333c1dd678257d8b3d71cbd683e0923ad2d3d0d");
  assert.equal(plan.mod.base, manifest.base);
  assert.notEqual(plan.appRevision, plan.mod.base);
  manifest.base = plan.appRevision;
  writeFileSync(path, JSON.stringify(manifest));
  assert.equal(call(args).state, "planned");
  manifest.target.repo = "other/vscode";
  writeFileSync(path, JSON.stringify(manifest));
  assert.match(call(args, 2).error, /Expected a package/);
  assert.equal(existsSync(join(home, ".agent-native/apps/vscode")), false);
});

test("VS Code refuses each stock identity field, including mixed Cursor profiles", async (t) => {
  const { checkCodeProduct } = await import("../src/native.ts");
  const { home } = setup(t);
  const path = join(home, "product.json");
  const product = {
    nameShort: "My Code",
    nameLong: "My Code",
    applicationName: "my-code",
    dataFolderName: ".my-code",
    sharedDataFolderName: ".my-code-shared",
    darwinBundleIdentifier: "com.agentnative.mycode",
  };
  writeFileSync(path, JSON.stringify(product));
  checkCodeProduct(home);
  const override = join(home, "product.overrides.json");
  writeFileSync(override, JSON.stringify({ nameShort: "Code" }));
  assert.throws(() => checkCodeProduct(home), /product.overrides/);
  rmSync(override);
  for (const [key, value] of Object.entries({
    nameShort: "Cursor",
    nameLong: "Visual Studio Code",
    applicationName: "code-oss",
    dataFolderName: ".vscode",
    sharedDataFolderName: ".cursor-shared",
    darwinBundleIdentifier: "com.microsoft.VSCode",
  })) {
    writeFileSync(path, JSON.stringify({ ...product, [key]: value }));
    assert.throws(() => checkCodeProduct(home), /Refusing to open VS Code/);
  }
});

test("My Code keeps the 103-byte socket boundary and a compact profile across moves", async (t) => {
  if (process.platform === "win32") return t.skip("macOS paths");
  const { codeLaunch, codeUserData } = await import("../src/native.ts");
  const root = realpathSync(mkdtempSync("/tmp/an-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const commonAt = (home) => join(home, ".agent-native/apps/vscode/.git");
  const socket = (data) => Buffer.byteLength(join(data, "1.15-main.sock"));
  // Give the real temporary homes exactly the byte length of the Mac paths.
  for (const [name, bytes] of [
    ["a".repeat(25), 103],
    ["b".repeat(26), 104],
    ["界".repeat(9), 105],
    ["d".repeat(34), 112],
  ]) {
    const size = Buffer.byteLength("/Users/" + name);
    const prefix = join(root, name[0]);
    const home = prefix + "x".repeat(size - Buffer.byteLength(prefix));
    const common = commonAt(home);
    mkdirSync(common, { recursive: true });
    const profile = join(common, "agent-native/vscode");
    const regular = join(profile, "data");
    assert.equal(socket(regular), bytes);
    // A failed older launch can leave the default directory empty.
    if (bytes === 112) mkdirSync(regular, { recursive: true });
    const data = codeUserData(common);
    assert.equal(data, bytes === 103 ? regular : join(common, "an-vscode"));
    assert.ok(socket(data) <= 103);
    const env = { HOME: home };
    const args = codeLaunch("/build", profile, "/app", env, data);
    assert.deepEqual(args.slice(2, 8), [
      "--user-data-dir",
      data,
      "--extensions-dir",
      join(profile, "extensions"),
      "--shared-data-dir",
      join(profile, "shared"),
    ]);
    assert.equal(env.HOME, home);
    writeFileSync(join(data, "settings"), "keep");
    assert.equal(codeUserData(common), data);
    if (bytes === 103) {
      const deep = join(root, "moved-deeper-than-before");
      renameSync(home, deep);
      assert.throws(
        () => codeUserData(commonAt(deep)),
        /existing profile.*--dir/,
      );
    }
    if (bytes === 112) {
      const moved = join(root, "moved");
      renameSync(home, moved);
      const again = codeUserData(commonAt(moved));
      assert.equal(again, join(commonAt(moved), "an-vscode"));
      assert.equal(readFileSync(join(again, "settings"), "utf8"), "keep");
    }
  }
});

test("My Code recovers an empty compact directory left before the profile choice", async (t) => {
  if (process.platform === "win32") return t.skip("macOS paths");
  const { codeUserData } = await import("../src/native.ts");
  const root = realpathSync(mkdtempSync("/tmp/an-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const width =
    112 -
    Buffer.byteLength(join(root, "agent-native/vscode/data/1.15-main.sock")) -
    1;
  for (const scenario of ["occupied", "empty", "regular"]) {
    const common = join(
      root,
      scenario === "regular" ? scenario : scenario.padEnd(width, "x"),
    );
    const compact = join(common, "an-vscode");
    const profile = join(common, "agent-native/vscode");
    const choice = join(profile, "user-data.json");
    const regular = join(profile, "data");
    mkdirSync(compact, { recursive: true });
    if (scenario !== "regular")
      assert.equal(Buffer.byteLength(join(regular, "1.15-main.sock")), 112);
    if (scenario === "occupied") {
      const draft = join(compact, "draft");
      writeFileSync(draft, "unsaved");
      assert.throws(() => codeUserData(common), /ambiguous/);
      assert.equal(existsSync(choice), false);
      assert.equal(readFileSync(draft, "utf8"), "unsaved");
      continue;
    }
    const expected = scenario === "regular" ? regular : compact;
    assert.equal(codeUserData(common), expected);
    assert.equal(
      JSON.parse(readFileSync(choice, "utf8")),
      scenario === "regular" ? "regular" : "compact",
    );
    assert.equal(codeUserData(common), expected);
    rmSync(expected, { recursive: true });
    assert.throws(() => codeUserData(common), /missing/);
  }
});

test("My Code preserves legacy data, refuses redirects and explains when no socket fits", async (t) => {
  if (process.platform === "win32") return t.skip("macOS paths");
  const { codeUserData } = await import("../src/native.ts");
  const root = realpathSync(mkdtempSync("/tmp/an-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const common = join(root, "c".repeat(70 - Buffer.byteLength(root) - 1));
  const profile = join(common, "agent-native/vscode");
  const data = join(profile, "data");
  const compact = join(common, "an-vscode");
  mkdirSync(data, { recursive: true });
  writeFileSync(join(data, "draft"), "unsaved");
  assert.throws(
    () => codeUserData(common),
    (e) => e.message.includes(data) && /installed.*--dir/.test(e.message),
  );
  assert.equal(readFileSync(join(data, "draft"), "utf8"), "unsaved");
  assert.equal(existsSync(compact), false);
  const deep = join(root, "x".repeat(100));
  mkdirSync(deep);
  assert.throws(() => codeUserData(deep), /installed.*--dir/);
  assert.equal(existsSync(join(deep, "an-vscode")), false);
  const other = join(root, "outside");
  mkdirSync(other);
  for (const path of [compact, data, profile]) {
    rmSync(path, { recursive: true, force: true });
    symlinkSync(other, path);
    assert.throws(() => codeUserData(common), /redirected/);
    rmSync(path);
  }
  mkdirSync(profile);
  symlinkSync(join(other, "missing"), join(profile, "user-data.json"));
  assert.throws(() => codeUserData(common), /regular file/);
  assert.deepEqual(readdirSync(other), []);
});

test("VS Code preserves caller settings unless the test profile is explicit", async () => {
  const { codeLaunch } = await import("../src/native.ts");
  const user = {
    HOME: "/fixture",
    GIT_CONFIG_GLOBAL: "/fixture/gitconfig",
    CFFIXED_USER_HOME: "/fixture",
    XDG_CONFIG_HOME: "/fixture/config",
  };
  for (const mode of [undefined, "0", "1"]) {
    const env = { ...user, AN_MOD_TEST_PROFILE: mode };
    const args = codeLaunch("/build", "/profile", "/app", env, "/profile/data");
    const testProfile = mode === "1";
    assert.equal(args.includes("--use-mock-keychain"), testProfile);
    assert.equal(args.includes("--password-store=basic"), testProfile);
    assert.equal(env.HOME, testProfile ? "/profile/home" : user.HOME);
    assert.equal(env.CFFIXED_USER_HOME, env.HOME);
    assert.equal(
      env.XDG_CONFIG_HOME,
      testProfile ? "/profile/home/.config" : user.XDG_CONFIG_HOME,
    );
    assert.equal(
      env.GIT_CONFIG_GLOBAL,
      testProfile ? "/dev/null" : user.GIT_CONFIG_GLOBAL,
    );
    assert.deepEqual(args.slice(2, 8), [
      "--user-data-dir",
      "/profile/data",
      "--extensions-dir",
      "/profile/extensions",
      "--shared-data-dir",
      "/profile/shared",
    ]);
  }
  const inherited = {};
  codeLaunch("/build", "/profile", "/app", inherited, "/profile/data");
  assert.equal("GIT_CONFIG_GLOBAL" in inherited, false);
});

test("Live Component prints a pasteable command even for shell metacharacters", () => {
  const cwd = "/build path/it's $(false)";
  const command = liveComponentCommand(cwd);
  assert.equal(
    execFileSync("sh", ["-c", 'node() { printf "%s" "$1"; }; ' + command], {
      encoding: "utf8",
    }),
    join(cwd, "scripts/live-component.mjs"),
  );
});

test("a downloaded pnpm is linked before use", (t) => {
  if (process.platform === "win32") return t.skip("POSIX executables");
  const { home, env } = setup(t);
  const modules = join(home, "npx/node_modules");
  const bin = join(modules, ".bin");
  const pnpm = join(modules, "pnpm");
  const tools = join(home, "tools");
  for (const folder of [bin, pnpm, tools])
    mkdirSync(folder, { recursive: true });
  const script = (path, text) => writeFileSync(path, text, { mode: 0o755 });
  // pnpm 12's launcher has no shebang until its install script replaces it.
  script(join(pnpm, "pnpm"), "exit 7\n");
  symlinkSync("../pnpm/pnpm", join(bin, "pnpm"));
  writeFileSync(
    join(pnpm, "install.js"),
    `require("node:fs").writeFileSync(
      require("node:path").join(__dirname, "pnpm"),
      "#!/bin/sh\\necho 12.26.0\\n",
    );\n`,
  );
  script(
    join(bin, "node"),
    `#!/bin/sh
if [ "$1" = --version ]; then echo v24.22.3; else exec "${process.execPath}" "$@"; fi
`,
  );
  script(join(tools, "pnpm"), "#!/bin/sh\necho 1.0.0\n");
  script(join(tools, "npm"), `#!/bin/sh\necho "${bin}:$PATH"\n`);
  const source = new URL("../src/toolchain.ts", import.meta.url).href;
  const path = execFileSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `import { toolEnvironment } from ${JSON.stringify(source)};
       console.log(toolEnvironment("24.22.3", "pnpm", "12.26.0", "retry").PATH);`,
    ],
    { env: { ...env, PATH: tools + ":/usr/bin:/bin" }, encoding: "utf8" },
  );
  assert.equal(path.split(":")[0], bin);
});

test("VS Code checks the bundle even on repeat opens and isolates all profile paths", (t) => {
  if (process.platform !== "darwin") return t.skip("macOS bundle fixture");
  // macOS runner temp directories can exceed even the compact socket limit.
  const { home, env, call, repo } = setup(
    t,
    false,
    {},
    "/private/tmp/an-mods-vscode-profile-",
  );
  const product = {
    nameShort: "Code - OSS",
    nameLong: "Code - OSS",
    applicationName: "code-oss",
    dataFolderName: ".vscode-oss",
    sharedDataFolderName: ".vscode-oss-shared",
    darwinBundleIdentifier: "com.visualstudio.code.oss",
  };
  writeFileSync(join(repo, "product.json"), JSON.stringify(product));
  writeFileSync(
    join(repo, "package.json"),
    JSON.stringify({ packageManager: "pnpm@12.26.0" }),
  );
  git(repo, "add", ".");
  execFileSync("git", ["commit", "-qm", "Stock identity"], { cwd: repo, env });
  git(home, "clone", "-q", "--bare", repo, "vscode.git");
  env.GIT_CONFIG_VALUE_0 = "https://github.com/microsoft/";
  const app = call([
    "install",
    "microsoft/vscode@" + git(repo, "rev-parse", "HEAD"),
  ]);
  // Older versions registered these checkouts without a launch command.
  const registrations = join(home, ".agent-native/mods/apps");
  const file = join(registrations, readdirSync(registrations)[0]);
  const record = JSON.parse(readFileSync(file, "utf8"));
  writeFileSync(file, JSON.stringify({ ...record, launch: [] }));
  const profile = join(app.root, ".git/agent-native/vscode");
  env.PATH = home + ":" + env.PATH;
  env.AN_MOD_TEST_PROFILE = "1";
  env.VSCODE_PORTABLE = home;
  env.VSCODE_APPDATA = home;
  env.VSCODE_EXTENSIONS = home;
  env.TEST_ROOT = home;
  writeFileSync(join(home, "node"), "#!/bin/sh\necho v24.22.3\n", {
    mode: 0o755,
  });
  writeFileSync(
    join(home, "pnpm"),
    `#!/bin/sh
set -eu
if [ "$1" = --version ]; then echo 12.26.0; exit; fi
[ "$HOME" = "$TEST_ROOT/.agent-native/apps/vscode/.git/agent-native/vscode/home" ] || exit 3
[ "$GIT_CONFIG_GLOBAL" = /dev/null ] || exit 4
[ "$PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD" = 1 ] || exit 5
echo "$*" >> "$TEST_ROOT/steps"
case "$*" in
  'install --frozen-lockfile')
    if [ -e "$TEST_ROOT/limited" ]; then
      echo 'GET https://api.github.com/repos/x/releases'
      echo 'Error: Request failed: 403'
      exit 1
    fi
    mkdir -p node_modules ;;
  'run electron')
    bundle=".build/electron/My Code.app/Contents"
    mkdir -p "$bundle/MacOS"
    echo '{"CFBundleName":"My Code","CFBundleIdentifier":"com.agentnative.mycode"}' > "$bundle/Info.plist"
    cat > "$bundle/MacOS/My Code" <<'SCRIPT'
#!/bin/sh
[ -z "$VSCODE_PORTABLE$VSCODE_APPDATA$VSCODE_EXTENSIONS" ] || exit 1
printf '%s\\n' "$HOME" "$@" > "$TEST_ROOT/args"
SCRIPT
    chmod +x "$bundle/MacOS/My Code";;
  'run download-builtin-extensions') exit 1;;
  'run build-fast') mkdir -p out; touch out/main.js;;
  *) exit 2;;
esac
`,
    { mode: 0o755 },
  );
  const args = ["open", "vscode", "--foreground"];
  writeFileSync(join(home, "limited"), "");
  assert.match(call(args, 1).error, /GitHub's hourly download limit/);
  rmSync(join(home, "limited"));
  rmSync(join(home, "steps"));
  const result = call(args);
  assert.equal(result.state, "closed");
  assert.deepEqual(
    JSON.parse(readFileSync(join(app.root, "product.json"), "utf8")),
    product,
  );
  const launchProduct = join(result.cwd, "product.json");
  const branded = readFileSync(launchProduct, "utf8");
  assert.equal(JSON.parse(branded).nameShort, "My Code");
  writeFileSync(launchProduct, JSON.stringify(product));
  assert.match(call(args, 2).error, /Refusing to open VS Code/);
  writeFileSync(launchProduct, branded);
  const lines = readFileSync(join(home, "args"), "utf8").split("\n");
  assert.equal(lines[0], join(profile, "home"));
  for (const [flag, folder] of [
    ["--user-data-dir", "../../an-vscode"],
    ["--extensions-dir", "extensions"],
    ["--shared-data-dir", "shared"],
  ]) {
    assert.equal(lines[lines.indexOf(flag) + 1], join(profile, folder));
  }
  assert.equal(call(args).state, "closed");
  assert.deepEqual(
    readFileSync(join(home, "steps"), "utf8").trim().split("\n"),
    [
      "install --frozen-lockfile",
      "run electron",
      "run download-builtin-extensions",
      "run build-fast",
    ],
  );
  writeFileSync(
    join(result.cwd, ".build/electron/My Code.app/Contents/Info.plist"),
    JSON.stringify({
      CFBundleName: "My Code",
      CFBundleIdentifier: "com.microsoft.VSCode",
    }),
  );
  assert.match(call(args, 2).error, /different name or bundle ID/);
});

test("Ghostty Tag starts with its own settings file and never the person's", (t) => {
  if (process.platform !== "darwin" || process.arch !== "arm64")
    return t.skip("Apple silicon bundle fixture");
  const { home, env, call, repo } = setup(t);
  const project = join(repo, "macos/Ghostty.xcodeproj");
  mkdirSync(project, { recursive: true });
  writeFileSync(
    join(project, "project.pbxproj"),
    "PRODUCT_BUNDLE_IDENTIFIER = com.agentnative.ghosttytag;\n",
  );
  git(repo, "add", ".");
  execFileSync("git", ["commit", "-qm", "Tag"], { cwd: repo, env });
  git(home, "clone", "-q", "--bare", repo, "ghostty.git");
  env.GIT_CONFIG_VALUE_0 = "https://github.com/ghostty-org/";
  const app = call([
    "install",
    "ghostty-org/ghostty@" + git(repo, "rev-parse", "HEAD"),
  ]);
  const args = ["open", "ghostty", "--foreground"];
  env.PATH = home + ":" + env.PATH;
  const tool = (name, script) =>
    writeFileSync(join(home, name), "#!/bin/sh\n" + script + "\n", {
      mode: 0o755,
    });
  // A new Mac gets the whole list before anything is built.
  for (const name of ["xcodebuild", "xcrun", "msgfmt"]) tool(name, "exit 1");
  tool("zig", "echo 0.16.0");
  const missing = () =>
    [...call(args, 2).error.matchAll(/^- ([\w']+)/gm)].map((m) => m[1]);
  assert.deepEqual(missing(), ["Xcode", "Zig", "gettext"]);
  tool("xcodebuild", "echo 'Xcode 16.4'");
  assert.deepEqual(missing(), ["Xcode", "Zig", "gettext"]);
  tool("xcodebuild", "echo 'Xcode 26.0'; echo 'Build version 17A1'");
  assert.deepEqual(missing(), ["Apple's", "Zig", "gettext"]);
  for (const name of ["xcrun", "msgfmt"]) tool(name, "exit 0");
  assert.deepEqual(missing(), ["Zig"]);
  // Stop in the first build step, then stand in for the finished build.
  tool("zig", '[ "$1" = version ] && echo 0.17.0');
  assert.match(call(args, 1).error, /GhosttyKit with Zig 0\.17\.0 failed/);
  const profile = join(app.root, ".git/agent-native/ghostty");
  const commit = git(app.root, "rev-parse", "HEAD");
  // The build lives in the one visible source folder, keyed by commit.
  const bundle = join(
    app.root,
    "../ghostty-source",
    "macos/build/ReleaseLocal/GhosttyTag.app/Contents",
  );
  mkdirSync(join(bundle, "MacOS"), { recursive: true });
  mkdirSync(join(profile, "built"), { recursive: true });
  writeFileSync(join(profile, "built", commit), "true");
  const plist = {
    CFBundleIdentifier: "com.agentnative.ghosttytag",
    CFBundleName: "GhosttyTag",
    CFBundleDisplayName: "Ghostty Tag",
    CFBundleExecutable: "ghostty",
  };
  writeFileSync(join(bundle, "Info.plist"), JSON.stringify(plist));
  env.TEST_ROOT = home;
  env.GHOSTTY_CONFIG_PATH = join(home, "personal");
  env.GHOSTTY_RESOURCES_DIR = join(home, "personal");
  writeFileSync(
    join(bundle, "MacOS/ghostty"),
    `#!/bin/sh
env | grep '^GHOSTTY_' > "$TEST_ROOT/ghostty-env"
printf '%s\\n' "$@" > "$TEST_ROOT/args"
`,
    { mode: 0o755 },
  );
  const config = join(profile, "config.ghostty");
  for (const text of ["", "font-size = 22\n"]) {
    if (text) writeFileSync(config, text);
    assert.equal(call(args).state, "closed");
    assert.deepEqual(
      readFileSync(join(home, "args"), "utf8").trim().split("\n").slice(0, 2),
      ["--config-default-files=false", "--config-file=" + config],
    );
    assert.equal(readFileSync(join(home, "ghostty-env"), "utf8"), "");
    assert.equal(readFileSync(config, "utf8"), text);
  }
  writeFileSync(
    join(bundle, "Info.plist"),
    JSON.stringify({ ...plist, CFBundleIdentifier: "com.mitchellh.ghostty" }),
  );
  assert.match(call(args, 2).error, /different Ghostty app/);
});

test("My Editor keeps its own identity, settings and sign-in store", (t) => {
  if (process.platform !== "darwin" || process.arch !== "arm64")
    return t.skip("Apple silicon bundle fixture");
  const { home, env, call, repo } = setup(t);
  const stock = {
    "crates/zed_credentials_provider/src/zed_credentials_provider.rs":
      "if use_development_provider {",
    "crates/paths/src/paths.rs": 'pub const APP_NAME: &str = "Zed";',
    "crates/release_channel/src/lib.rs":
      'ReleaseChannel::Dev => "Zed Dev",\nReleaseChannel::Dev => "dev.zed.Zed-Dev",',
    "crates/zed/Cargo.toml":
      'name = "zed"\ndefault-run = "zed"\n[[bin]]\nname = "zed"\n',
    "crates/zed/src/main.rs":
      "if let Some(directory) = args.user_data_dir.as_deref() {",
    "crates/zed/src/zed.rs":
      'Some("About Zed".into()) img(self.app_icon.clone()).size_16()',
    "assets/images/zed_logo.svg": "<svg/>",
    "crates/zed/src/zed/app_menus.rs":
      'name: "Zed".into(), "About Zed" "Hide Zed" "Quit Zed"',
    "crates/onboarding/src/onboarding.rs": '"Welcome to Zed"',
    "crates/workspace/src/welcome.rs": '"Welcome back to Zed" "Welcome to Zed"',
    "rust-toolchain.toml": '[toolchain]\nchannel = "1.100.0"\n',
  };
  for (const [file, text] of Object.entries(stock)) {
    mkdirSync(resolve(repo, file, ".."), { recursive: true });
    writeFileSync(join(repo, file), text);
  }
  git(repo, "add", ".");
  execFileSync("git", ["commit", "-qm", "Zed"], { cwd: repo, env });
  git(home, "clone", "-q", "--bare", repo, "zed.git");
  env.GIT_CONFIG_VALUE_0 = "https://github.com/zed-industries/";
  const app = call([
    "install",
    "zed-industries/zed@" + git(repo, "rev-parse", "HEAD"),
  ]);
  const args = ["open", "zed", "--foreground"];
  const profile = join(app.root, ".git/agent-native/zed");
  Object.assign(env, {
    PATH: home + ":" + env.PATH,
    TEST_ROOT: home,
    ZED_RELEASE_CHANNEL: "stable",
    ZED_DEVELOPMENT_USE_KEYCHAIN: "1",
  });
  const tool = (name, script) =>
    writeFileSync(join(home, name), "#!/bin/sh\n" + script + "\n", {
      mode: 0o755,
    });
  // A new Mac gets the whole list before anything is built.
  const missing = () =>
    [...call(args, 2).error.matchAll(/^- ([\w']+)/gm)].map((m) => m[1]);
  for (const name of ["cargo", "xcrun", "cmake"]) tool(name, "exit 1");
  assert.deepEqual(missing(), ["Rust", "Apple's", "CMake"]);
  for (const name of ["xcrun", "cmake"]) tool(name, "exit 0");
  tool("cargo", "echo 'cargo 1.99.1'");
  assert.deepEqual(missing(), ["Rust"]);
  // rustup without the version that Zed asks for downloads it in the build.
  tool(
    "cargo",
    `if [ "$1" = --version ]; then
  echo "error: toolchain '1.100.0' is not installed" >&2
  exit 1
fi
[ "$HOME" != "$TEST_ROOT" ] || exit 2
mkdir -p "$CARGO_TARGET_DIR/debug"
[ ! -e "$TEST_ROOT/broken" ] || exit 1
[ ! -e "$TEST_ROOT/stopped" ] || kill -INT $$
echo "$*" >> "$TEST_ROOT/builds"
out="$CARGO_TARGET_DIR/aarch64-apple-darwin/debug"
mkdir -p "$out"
cat > "$out/my-editor" <<'SCRIPT'
#!/bin/sh
{ printf '%s\\n' "$HOME" "$@"; env | grep '^ZED_'; } > "$TEST_ROOT/args"
SCRIPT
chmod +x "$out/my-editor"`,
  );
  writeFileSync(join(home, "broken"), "");
  assert.match(call(args, 1).error, /Building My Editor.*failed/);
  rmSync(join(home, "broken"));
  // Control-C leaves no gigabytes behind.
  assert.equal(existsSync(join(profile, "target")), true);
  writeFileSync(join(home, "stopped"), "");
  assert.match(call(args, 130).error, /Building My Editor.*stopped/);
  assert.equal(existsSync(join(profile, "target")), false);
  rmSync(join(home, "stopped"));
  // Usage data is off at first, and the person's later choice stays.
  const settings = join(profile, "data/config/settings.json");
  assert.deepEqual(JSON.parse(readFileSync(settings, "utf8")), {
    telemetry: { diagnostics: false, metrics: false },
  });
  writeFileSync(settings, "{}");
  // A personal Cargo target puts the finished program in another folder.
  mkdirSync(join(home, ".cargo"));
  writeFileSync(
    join(home, ".cargo/config.toml"),
    '[build]\ntarget = "wasm32-wasip2"\n',
  );
  const { cwd } = call(args);
  assert.deepEqual(
    readFileSync(join(home, "args"), "utf8").trim().split("\n"),
    [home, "--user-data-dir", join(profile, "data"), "ZED_RELEASE_CHANNEL=dev"],
  );
  assert.equal(statSync(join(profile, "data")).mode & 0o777, 0o700);
  assert.equal(readFileSync(settings, "utf8"), "{}");
  assert.equal(existsSync(join(profile, "target")), false);
  // Only the launch checkout is renamed.
  for (const [file, text] of Object.entries(stock))
    assert.equal(readFileSync(join(app.root, file), "utf8"), text);
  const source = (file) => readFileSync(join(cwd, "crates", file), "utf8");
  assert.match(
    source("zed_credentials_provider/src/zed_credentials_provider.rs"),
    /use_development_provider \|\| paths::APP_NAME == "My-Editor"/,
  );
  assert.match(
    source("release_channel/src/lib.rs"),
    /com\.agentnative\.myeditor/,
  );
  // Opening it again never builds.
  assert.equal(call(args).cwd, cwd);
  assert.equal(
    readFileSync(join(home, "builds"), "utf8").trim().split("\n").length,
    1,
  );
  // Leaving a version keeps its copy, because the app built from it opens with it again.
  const gitApp = (...args) =>
    execFileSync("git", args, { cwd: app.root, env, encoding: "utf8" }).trim();
  const originalCommit = gitApp("rev-parse", "HEAD");
  gitApp("commit", "-q", "--allow-empty", "-m", "Modded");
  const modded = gitApp("rev-parse", "HEAD");
  const copy = call(args).cwd;
  // One stable visible source folder moves between commits; it is never
  // a per-commit launch copy to trash.
  assert.equal(copy, cwd);
  assert.equal(
    execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: copy,
      env,
      encoding: "utf8",
    }).trim(),
    modded,
  );
  gitApp("reset", "-q", "--hard", "HEAD~1");
  const trash = { files: join(home, "trash") };
  mkdirSync(trash.files);
  const results = trashUnusedCopies(app.root, {
    current: originalCommit,
    trash,
    programs: () => "",
  });
  // Nothing still needed may be trashed: the built app for the original
  // commit stays keyed by that commit, outside the source folder.
  assert.ok(results.every((r) => !r.trashed));
  assert.equal(
    existsSync(
      join(
        profile,
        "built",
        originalCommit,
        "My Editor.app/Contents/Info.plist",
      ),
    ),
    true,
  );
  gitApp("reset", "-q", "--hard", modded);
  assert.equal(call(args).cwd, copy);
  gitApp("reset", "-q", "--hard", "HEAD~1");
  const info = join(
    profile,
    "built",
    originalCommit,
    "My Editor.app/Contents/Info.plist",
  );
  const plist = readFileSync(info, "utf8");
  writeFileSync(info, plist.replace("com.agentnative.myeditor", "dev.zed.Zed"));
  assert.match(call(args, 2).error, /different My Editor app/);
  writeFileSync(info, plist);
  writeFileSync(
    join(cwd, "crates/paths/src/paths.rs"),
    stock["crates/paths/src/paths.rs"],
  );
  assert.match(call(args, 2).error, /Unexpected My Editor identity/);
  renameSync(join(profile, "data"), join(profile, "saved"));
  symlinkSync(home, join(profile, "data"));
  assert.match(call(args, 2).error, /redirected My Editor profile/);
});

test("native catalog targets stay separate from host-only mods", (t) => {
  const { call, home } = setup(t);
  const data = catalogData(
    JSON.parse(readFileSync("../docs/public/mods/index.json", "utf8")),
  );
  for (const [id, repo, base] of [
    [
      "ghostty",
      "ghostty-org/ghostty",
      "83fb95624b0439ee660c2679b43b38c8b63769cd",
    ],
    ["vscode", "microsoft/vscode", "5333c1dd678257d8b3d71cbd683e0923ad2d3d0d"],
    ["zed", "zed-industries/zed", "3b41dc26161f439597e42a189131869c46775d8c"],
  ]) {
    const app = data.apps.find((a) => a.id === id);
    assert.equal(app.repo, repo);
    assert.equal(app.base, base);
  }
  for (const [app, id] of [
    ["ghostty", "ghostty-fix-this-error"],
    ["code-server", "code-server-route-comments"],
    ["vscode", "code-server-route-comments"],
  ]) {
    const row = listing(data, id);
    assert.equal(
      call([app, id, "--plan"], 2).error,
      "This mod needs Desktop or a matching app release. See " + row.url,
    );
  }
  const path = join(home, "catalog.json");
  data.mods.push({
    id: "vscode-test",
    app: "vscode",
    status: "desktop",
    title: "Test",
    summary: "",
    url: "https://example.org",
  });
  for (const apps of [data.apps, [...data.apps].reverse()]) {
    writeFileSync(path, JSON.stringify({ ...data, apps }));
    const find = (repo) =>
      call(["find", "--repo", repo, "--catalog", path]).mods.map((m) => m.app);
    assert.deepEqual(
      new Set(find("vscode")),
      new Set(["vscode", "code-server"]),
    );
    assert.deepEqual(new Set(find("code-server")), new Set(["code-server"]));
    assert.deepEqual(new Set(find("microsoft/vscode")), new Set(["vscode"]));
  }
});

test("one-command source plans require each listing's own pinned app revision", (t) => {
  const { home, env, mod } = setup(t);
  const dir = mod("custom");
  const patch = readFileSync(join(dir, "changes.patch"), "utf8");
  const manifest = JSON.parse(readFileSync(join(dir, "mod.json"), "utf8"));
  const src = join(home, "packages/mods/src");
  cpSync("src", src, { recursive: true });
  const catalog = join(home, "packages/docs/public/mods");
  const objects = join(home, ".agent-native/mods/objects");
  for (const folder of [catalog, objects])
    mkdirSync(folder, { recursive: true });
  const data = JSON.parse(
    readFileSync("../docs/public/mods/index.json", "utf8"),
  );
  for (const id of ["vscode", "ghostty", "zed"]) {
    const app = data.apps.find((a) => a.id === id);
    assert.ok(app.base);
    const text = JSON.stringify({
      ...manifest,
      app: id,
      base: app.base,
      target: { repo: app.repo, subdir: "." },
    });
    for (const content of [text, patch])
      writeFileSync(join(objects, hash(content)), content);
    const row = {
      app: id,
      id: "custom",
      title: "Custom",
      summary: "Change item",
      status: "source",
      url: "https://example.org",
      source: {
        id: "custom",
        version: 1,
        base: app.base,
        manifest: hash(text),
        patch: hash(patch),
        identity: hash(patch),
      },
    };
    const plan = () => {
      writeFileSync(
        join(catalog, "index.json"),
        JSON.stringify({ ...data, mods: [row] }),
      );
      const result = spawnSync(
        process.execPath,
        [join(src, "cli.ts"), id, "custom", "--plan", "--json"],
        {
          env: {
            ...env,
            AGENT_NATIVE_MODS_CATALOG: join(catalog, "index.json"),
          },
          cwd: home,
          encoding: "utf8",
        },
      );
      return JSON.parse(result.stdout);
    };
    assert.equal(plan().repo, app.repo);
    row.source.base = "0".repeat(40);
    assert.match(plan().error, /matching app release/);
    app.base = row.source.base;
    assert.match(
      plan().error,
      new RegExp("npx an-mod@latest " + id + " custom"),
    );
  }
});

void test("bundled Excalidraw, Ghostty, VS Code, Zed and FigCraft mods plan offline against their pinned sources", (t) => {
  const { home, call } = setup(t);
  const data = catalogData(
    JSON.parse(readFileSync("../docs/public/mods/index.json", "utf8")),
  );
  const objects = join(home, ".agent-native/mods/objects");
  mkdirSync(objects, { recursive: true });
  for (const [app, id, repo] of [
    ["excalidraw", "excalidraw-run-diagram", "excalidraw/excalidraw"],
    ["ghostty", "ghostty-tag-agent", "ghostty-org/ghostty"],
    ["vscode", "vscode-agent-workbench", "microsoft/vscode"],
    ["vscode", "vscode-canvas", "microsoft/vscode"],
    ["vscode", "vscode-code-move", "microsoft/vscode"],
    ["vscode", "vscode-live-component", "microsoft/vscode"],
    ["vscode", "vscode-peel-stack", "microsoft/vscode"],
    ["vscode", "vscode-pr-map", "microsoft/vscode"],
    ["zed", "zed-test-screenshot", "zed-industries/zed"],
    ["figcraft", "figcraft-compare-gaps", "storytold/figcraft"],
    ["figcraft", "figcraft-merge-shades", "storytold/figcraft"],
  ]) {
    const { source } = listing(data, id);
    assert.ok(source);
    for (const [file, digest] of [
      ["mod.json", source.manifest],
      ["changes.patch", source.patch],
    ]) {
      const bytes = readFileSync(join("../../mods", app, id, file));
      assert.equal(hash(bytes), digest);
      writeFileSync(join(objects, digest), bytes);
    }
    const plan = call([app, id, "--plan"]);
    assert.equal(plan.app, app);
    assert.equal(plan.mod.id, id);
    assert.equal(plan.mod.base, source.base);
    assert.equal(plan.repo, repo);
    assert.equal(plan.recipe, undefined);
  }
  assert.equal(existsSync(join(home, ".agent-native/apps")), false);
});

function personalCommit(root) {
  writeFileSync(join(root, "work.txt"), "personal");
  git(root, "add", "work.txt");
  git(
    root,
    "-c",
    "user.name=Fixture",
    "-c",
    "user.email=test@example.invalid",
    "commit",
    "-qm",
    "My work",
  );
  return git(root, "rev-parse", "HEAD");
}

function recover(report, saved, env, home) {
  const message = report.brief ?? report.error;
  assert.ok(message.includes(saved.branch));
  assert.ok(message.includes(saved.recover));
  execFileSync("/bin/sh", ["-ec", saved.recover], {
    env,
    cwd: home,
    stdio: "pipe",
  });
}

test("detached commits keep saved mods visible and block unmodified launches and changes", (t) => {
  const { home, call, mod, env, base } = setup(t, true);
  const parent = join(home, "My apps' folder");
  const { root } = call([
    "install",
    "example/fixture",
    "--dir",
    parent,
    "--no-setup",
  ]);
  const first = call(["add", mod("first"), "--repo", root]);
  const personal = personalCommit(root);
  writeFileSync(join(root, "draft.txt"), "draft");
  const status = () => call(["status", "--repo", root]);
  const dirty = status();
  assert.match(dirty.brief, /commit or stash/i);
  assert.equal(readFileSync(join(root, "draft.txt"), "utf8"), "draft");
  rmSync(join(root, "draft.txt"));
  const report = status();
  assert.equal(report.published, false);
  assert.equal(report.commit, personal);
  assert.deepEqual(report.mods, []);
  assert.match(report.brief, /not active here/);
  assert.ok(!report.brief.includes("stash"));
  assert.equal(report.savedMods.length, 1);
  const [saved] = report.savedMods;
  assert.equal(saved.branch, first.branch);
  assert.equal(saved.commit, first.commit);
  assert.deepEqual(saved.mods, ["first"]);
  assert.ok(saved.recover.includes(base));
  const output = execFileSync(
    process.execPath,
    [cli, "status", "--repo", root],
    {
      env,
      encoding: "utf8",
    },
  );
  assert.equal(output.trim(), report.brief);
  const open = ["open", "fixture", "--dir", parent, "--foreground"];
  for (const args of [
    open,
    ["add", mod("second"), "--repo", root],
    ["remove", "first", "--repo", root],
    ["rollback", "--repo", root],
  ]) {
    const blocked = call(args, 3);
    assert.equal(blocked.error, report.brief);
    assert.deepEqual(blocked.savedMods, report.savedMods);
  }
  const refused = spawnSync(process.execPath, [cli, ...open], {
    env,
    encoding: "utf8",
  });
  assert.equal(refused.status, 3);
  assert.equal(refused.stderr.trim(), report.brief);
  assert.ok(!existsSync(join(home, "ran")));
  assert.equal(git(root, "rev-parse", "HEAD"), personal);
  assert.equal(git(root, "rev-parse", first.branch), first.commit);
  recover(report, saved, env, home);
  assert.equal(git(root, "rev-parse", "HEAD"), base);
  assert.equal(git(root, "rev-parse", report.backupBranch), personal);
  assert.equal(
    git(root, "show", report.backupBranch + ":work.txt"),
    "personal",
  );
  assert.equal(status().mods[0].id, "first");
  writeFileSync(
    join(home, "npm"),
    '#!/bin/sh\nif [ "$1" = run ]; then cat item.txt > "$HOME/ran"; fi\n',
    { mode: 0o755 },
  );
  env.PATH = home + ":/usr/bin:/bin";
  assert.equal(call([...open, "--yes"]).commit, first.commit);
  assert.equal(readFileSync(join(home, "ran"), "utf8"), "first\n");
});

test("a detached commit can continue without its saved mods on the suggested branch", (t) => {
  const { home, call, mod, env } = setup(t, true);
  const { root } = call(["install", "example/fixture"]);
  const saved = call(["add", mod("first"), "--repo", root]);
  const personal = personalCommit(root);
  const { brief, backupBranch } = call(["status", "--repo", root]);
  const [hint, command] = brief.split("\n").slice(-2);
  assert.match(hint, /without these mods/);
  execFileSync("/bin/sh", ["-ec", command], { env, cwd: home, stdio: "pipe" });
  assert.equal(git(root, "branch", "--show-current"), backupBranch);
  assert.equal(call(["open", "fixture", "--foreground"]).commit, personal);
  assert.equal(git(root, "rev-parse", saved.branch), saved.commit);
});

test("a new named branch opens without the mods saved on another branch", (t) => {
  const { call, mod, home } = setup(t, true);
  const { root } = call(["install", "example/fixture"]);
  const saved = call(["add", mod("first"), "--repo", root]);
  git(root, "switch", "-qc", "my-changes");
  const personal = personalCommit(root);
  const report = call(["list"], 0, root);
  assert.deepEqual(report.mods, []);
  assert.ok(report.note.includes(saved.branch));
  assert.equal(call(["open", "fixture", "--foreground"]).commit, personal);
  assert.equal(readFileSync(join(home, "ran"), "utf8"), root);
  assert.equal(git(root, "rev-parse", saved.branch), saved.commit);
});

test("a changed branch explains how to save commits and recover each mod set", (t) => {
  const { call, mod, home, env, repo } = setup(t);
  const first = call(["add", mod("first")], 0, repo);
  git(repo, "switch", "-qc", "other");
  const second = call(["add", mod("second")], 0, repo);
  git(repo, "switch", "-q", "main");
  const personal = personalCommit(repo);
  git(repo, "branch", "mods-" + first.commit.slice(0, 8), personal);
  const report = call(["status"], 3, repo);
  assert.match(report.error, /main.*changed/);
  assert.match(report.error, /choose one/i);
  assert.equal(report.savedMods.length, 2);
  assert.equal(git(repo, "rev-parse", "HEAD"), personal);
  git(repo, "switch", "-q", "--detach", personal);
  const detached = call(["status"], 0, repo);
  assert.deepEqual(detached.savedMods, report.savedMods);
  assert.match(detached.brief, /choose one/i);
  git(repo, "switch", "-q", "main");
  for (const original of [first, second]) {
    const stale = call(["rollback"], 3, repo);
    const saved = stale.savedMods.find((s) => s.branch === original.branch);
    assert.deepEqual(saved.mods, [original.mods[0].id]);
    assert.ok(saved.recover.includes(original.commit));
    recover(stale, saved, env, home);
    assert.equal(git(repo, "rev-parse", stale.backupBranch), personal);
    assert.equal(git(repo, "rev-parse", "main"), personal);
    assert.equal(git(repo, "rev-parse", "HEAD"), original.commit);
    assert.equal(call(["status"], 0, repo).mods[0].id, original.mods[0].id);
    git(repo, "switch", "-q", "main");
  }
});

test("recovery keeps an ignored local file that the saved mods would replace", (t) => {
  const { call, mod, env, home, repo } = setup(t);
  const origin = "https://github.com/example/fixture.git";
  git(repo, "remote", "add", "origin", origin);
  git(repo, "switch", "-qc", "tracked");
  writeFileSync(join(repo, "local.cfg"), "from the mods branch");
  git(repo, "add", "local.cfg");
  const identity = ["-c", "user.name=Fixture"];
  identity.push("-c", "user.email=test@example.invalid");
  git(repo, ...identity, "commit", "-qm", "Track settings");
  call(["add", mod("first")], 0, repo);
  git(repo, "rm", "-q", "--cached", "local.cfg");
  writeFileSync(join(repo, ".gitignore"), "local.cfg\n");
  git(repo, "add", ".gitignore");
  const personal = personalCommit(repo);
  writeFileSync(join(repo, "local.cfg"), "mine");
  const [saved] = call(["status"], 3, repo).savedMods;
  assert.throws(
    () =>
      execFileSync("/bin/sh", ["-ec", saved.recover], {
        env,
        cwd: home,
        stdio: "pipe",
      }),
    /local\.cfg/,
  );
  assert.equal(readFileSync(join(repo, "local.cfg"), "utf8"), "mine");
  assert.equal(git(repo, "rev-parse", "HEAD"), personal);
  git(repo, "switch", "-q", "--detach", personal);
  const [detached] = call(["status"], 0, repo).savedMods;
  assert.ok(detached.recover.includes("switch --no-overwrite-ignore"));
});

test("unreadable saved mods don't hide the sets that still work", (t) => {
  const { call, mod, env, home, repo } = setup(t);
  const broken = call(["add", mod("first")], 0, repo);
  git(repo, "switch", "-qc", "other");
  const healthy = call(["add", mod("second")], 0, repo);
  git(repo, "switch", "-q", "--detach", broken.commit);
  const lock = ".agent-native/mods.lock.json";
  writeFileSync(join(repo, lock), "{");
  git(repo, "add", lock);
  personalCommit(repo);
  git(repo, "update-ref", "refs/heads/" + broken.branch, "HEAD");
  git(repo, "switch", "-q", "main");
  for (const args of [["status"], ["add", mod("third")]]) {
    const current = call(args, 3, repo);
    assert.ok(
      current.error.startsWith(`The mods on ${broken.branch} can't be read.\n`),
    );
    assert.ok(!current.error.includes("Restore"));
    assert.deepEqual(
      current.savedMods.map((s) => s.branch),
      [healthy.branch],
    );
    assert.ok(!current.error.includes("keep working"));
  }
  git(repo, "switch", "-qc", "named", "other");
  const named = call(["status"], 0, repo);
  assert.ok(named.note.includes(healthy.branch));
  assert.ok(named.note.includes("can't be read: " + broken.branch));
  git(repo, "switch", "-q", "--detach", "other");
  personalCommit(repo);
  const report = call(["status"], 0, repo);
  assert.deepEqual(
    report.savedMods.map((s) => s.branch),
    [healthy.branch],
  );
  assert.ok(report.brief.includes("can't be read: " + broken.branch));
  recover(report, report.savedMods[0], env, home);
  assert.equal(git(repo, "rev-parse", "HEAD"), healthy.commit);
});

test("a saved set with the wrong kind of value doesn't hide the others", (t) => {
  const { call, mod, repo } = setup(t);
  const broken = call(["add", mod("first")], 0, repo);
  git(repo, "switch", "-qc", "other");
  const healthy = call(["add", mod("second")], 0, repo);
  const lock = ".agent-native/mods.lock.json";
  const stack = JSON.parse(git(repo, "show", broken.commit + ":" + lock));
  const [saved] = stack.mods;
  for (const damage of [
    { upstream: [stack.upstream] },
    { repo: undefined },
    { mods: [{ ...saved, id: [saved.id] }] },
    { mods: [{ ...saved, commit: [saved.commit] }] },
    { mods: [{ ...saved, checks: undefined }] },
    { mods: [{ ...saved, checks: [{ file: "a.txt" }] }] },
  ]) {
    git(repo, "switch", "-q", "--detach", broken.commit);
    writeFileSync(join(repo, lock), JSON.stringify({ ...stack, ...damage }));
    git(repo, "add", lock);
    personalCommit(repo);
    git(repo, "update-ref", "refs/heads/" + broken.branch, "HEAD");
    git(repo, "switch", "-q", "main");
    const current = call(["status"], 3, repo);
    assert.ok(current.error.startsWith(`The mods on ${broken.branch} can't`));
    git(repo, "switch", "-q", "--detach", "other");
    const report = call(["status"], 0, repo);
    assert.ok(report.brief.includes("can't be read: " + broken.branch));
    for (const { savedMods } of [current, report])
      assert.deepEqual(
        savedMods.map((s) => s.branch),
        [healthy.branch],
      );
  }
});

test("a Git failure isn't reported as a damaged mods file", (t) => {
  const { call, mod, repo } = setup(t);
  const saved = call(["add", mod("first")], 0, repo);
  const lock = ".agent-native/mods.lock.json";
  git(repo, "switch", "-qc", "recovered", saved.commit);
  const blob = git(repo, "rev-parse", "HEAD:" + lock);
  const object = join(repo, ".git/objects", blob.slice(0, 2), blob.slice(2));
  renameSync(object, object + ".moved");
  const { error } = call(["status"], 1, repo);
  assert.match(error, /^fatal: /);
  assert.ok(!error.includes("Restore"));
  renameSync(object + ".moved", object);
  assert.equal(call(["status"], 0, repo).mods[0].id, "first");
});

test("a branch recreated with unrelated history still offers its saved mods", (t) => {
  const { call, mod, env, home, repo } = setup(t);
  const saved = call(["add", mod("first")], 0, repo);
  git(repo, "switch", "-q", "--orphan", "fresh");
  const unrelated = personalCommit(repo);
  git(repo, "branch", "-f", "main", unrelated);
  git(repo, "switch", "-q", "main");
  const report = call(["status"], 3, repo);
  assert.match(report.error, /^Branch main changed after you added mods\./);
  assert.deepEqual(
    report.savedMods.map((s) => s.commit),
    [saved.commit],
  );
  recover(report, report.savedMods[0], env, home);
  assert.equal(git(repo, "rev-parse", "HEAD"), saved.commit);
  assert.equal(git(repo, "rev-parse", report.backupBranch), unrelated);
});

test("a committed mods file that can't be read names where it is and how to fix it", (t) => {
  const { call, mod, repo } = setup(t);
  const saved = call(["add", mod("first")], 0, repo);
  const lock = ".agent-native/mods.lock.json";
  git(repo, "switch", "-qc", "recovered", saved.commit);
  writeFileSync(join(repo, lock), "{");
  git(repo, "add", lock);
  const damaged = personalCommit(repo);
  const fix = `Restore ${lock} from an earlier commit.`;
  const named = call(["status"], 3, repo);
  assert.ok(
    named.error.startsWith(
      `The mods on branch recovered can't be read.\n${fix}\n`,
    ),
  );
  assert.deepEqual(
    named.savedMods.map((s) => s.branch),
    [saved.branch],
  );
  git(repo, "switch", "-q", "--detach");
  assert.ok(
    call(["status"], 3, repo).error.startsWith(
      `The mods on commit ${damaged.slice(0, 8)} can't be read.\n`,
    ),
  );
  git(repo, "switch", "-q", "recovered");
  git(repo, "update-ref", "-d", "refs/heads/" + saved.branch);
  const alone = call(["status"], 3, repo);
  assert.equal(
    alone.error,
    `The mods on branch recovered can't be read.\n${fix}`,
  );
  assert.deepEqual(alone.savedMods, []);
  git(repo, "checkout", "-q", saved.commit, "--", lock);
  personalCommit(repo);
  assert.equal(call(["status"], 0, repo).mods[0].id, "first");
});

function figCraftSources() {
  return {
    "apps/figcraft/src/main.rs":
      'else { "ai.storyteller.figcraft" }\nfig.set_startup_update_check(true);\n' +
      "if let Some(root) = launch_profile::current().root() {\n" +
      'figcraft_ui_egui::channel::install_nightly(env!("FIGCRAFT_BUILT_VERSION"), option_env!("FIGCRAFT_BUILD_SHA"));\n}',
    "apps/figcraft/src/services.rs":
      "config_dir_for(crate::launch_profile::current(), &craft_settings::Probe { platform_config_dir: platform_dir(), ..Default::default() })",
    "crates/text/src/fontdb.rs":
      "v.extend(craft_font_catalog::font_store_dir(&craft_font_catalog::FontEnv::from_process()));",
    "crates/engine/src/cmd/image.rs": 'base.join("FigCraft image edits")',
    "crates/agent/src/session.rs": 'temp_dir().join("figcraft-agent")',
    "crates/ui-egui/src/framework.rs":
      'const APP_ID: &str = "ai.storyteller.figcraft";\nid: "figcraft", name: "FigCraft"',
    "crates/ui-egui/src/channel.rs": 'else { "FigCraft" }',
    "crates/ui-egui/src/agents.rs":
      'pub const LAUNCHER_APP_ID: &str = "figcraft";\nconst APP_NAME: &str = "FigCraft";',
  };
}

for (const id of ["figcraft", "photocraft"])
  test(id + " checks Rust and Cargo before installing a Store mod", (t) => {
    if (process.platform === "win32")
      return t.skip("Uses POSIX fixture binaries");
    const { home, env, call, repo, mod, base } = setup(
      t,
      false,
      id === "figcraft"
        ? figCraftSources()
        : { "rust-toolchain.toml": '[toolchain]\nchannel = "1.100.0"\n' },
    );
    const dir = mod("custom");
    const app = {
      id,
      name: id,
      repo: "storytold/" + id,
      base,
    };
    const manifest = JSON.parse(readFileSync(join(dir, "mod.json"), "utf8"));
    manifest.app = app.id;
    manifest.target.repo = app.repo;
    const objects = join(home, ".agent-native/mods/objects");
    mkdirSync(objects, { recursive: true });
    function cache(text) {
      const digest = hash(text);
      writeFileSync(join(objects, digest), text);
      return digest;
    }
    const patch = cache(readFileSync(join(dir, "changes.patch"), "utf8"));
    const source = {
      id: manifest.id,
      version: 1,
      base,
      patch,
      identity: patch,
      manifest: cache(JSON.stringify(manifest)),
    };
    env.AGENT_NATIVE_MODS_CATALOG = join(home, "index.json");
    writeFileSync(
      env.AGENT_NATIVE_MODS_CATALOG,
      JSON.stringify({
        schemaVersion: 1,
        desktop: base,
        apps: [app],
        mods: [{ ...manifest, source }],
      }),
    );
    git(home, "clone", "-q", "--bare", repo, id + ".git");
    env.GIT_CONFIG_VALUE_0 = "https://github.com/storytold/";
    env.PATH = home + ":/usr/bin:/bin";
    const args = [app.id, manifest.id, "--foreground", "--yes"];
    writeFileSync(join(home, "cargo"), "#!/bin/sh\nexit 1\n", { mode: 0o755 });
    const rustc = join(home, "rustc");
    function expectNoInstall() {
      const message = call(args, 1).error;
      assert.match(message, /Rust 1\.95.*Cargo.*rustup\.rs/);
      assert.equal(existsSync(join(home, ".agent-native/mods/apps")), false);
      assert.equal(existsSync(join(home, ".agent-native/apps")), false);
      const plan = call([...args, "--plan"]);
      assert.equal(plan.installed, false);
      assert.equal(plan.warning, message);
      return message;
    }
    writeFileSync(rustc, "#!/bin/sh\nexit 1\n", { mode: 0o755 });
    const first = expectNoInstall();
    assert.equal(call(["install", id], 1).error, first);
    assert.equal(call(["install", app.repo + "@" + base], 1).error, first);
    assert.equal(expectNoInstall(), first);
    writeFileSync(
      rustc,
      '#!/bin/sh\n[ "$RUSTUP_AUTO_INSTALL" = 0 ] && echo rustc 1.95.0\n',
    );
    expectNoInstall();

    writeFileSync(
      join(home, "cargo"),
      `#!/bin/sh
[ "$1" = "--version" ] && exit 0
[ "$BUILD_OK" = yes ] || exit 1
[ "$RUSTUP_AUTO_INSTALL" = 0 ] && [ "$RUSTUP_TOOLCHAIN" = "$EXPECTED_TOOLCHAIN" ] || exit 2
mkdir -p target/release
printf '#!/bin/sh\\necho "\${RUSTUP_TOOLCHAIN-unset} \${RUSTUP_AUTO_INSTALL-unset}" > "$HOME/ran"\\n' > target/release/${id}
chmod +x target/release/${id}
printf '{"reason":"compiler-artifact","target":{"name":"${id}","kind":["bin"]},"executable":"%s"}\\n' "$PWD/target/release/${id}"
`,
    );
    delete env.RUSTUP_TOOLCHAIN;
    delete env.RUSTUP_AUTO_INSTALL;
    writeFileSync(
      join(home, "rustup"),
      `#!/bin/sh
[ "$RUSTUP_AUTO_INSTALL" = 0 ] && [ "$*" = "show active-toolchain" ] || exit 1
[ ! -f rust-toolchain.toml ] || exit 1
echo '1.96.0-test-host (default)'
`,
      { mode: 0o755 },
    );
    const caller = join(home, "other-project");
    mkdirSync(caller);
    writeFileSync(
      rustc,
      `#!/bin/sh
if [ -f rust-toolchain.toml ] && [ -z "$RUSTUP_TOOLCHAIN" ]; then exit 1; fi
if [ "$PWD" = "$HOME/other-project" ]; then echo rustc 1.80.0; else echo rustc 1.96.0; fi
`,
    );
    assert.equal(call([...args, "--plan"], 0, caller).warning, undefined);
    assert.equal(call([...args, "--dir", caller, "--plan"]).warning, first);
    git(
      repo,
      "remote",
      "add",
      "origin",
      "https://github.com/" + app.repo + ".git",
    );
    assert.equal(call([...args, "--repo", repo, "--plan"]).warning, undefined);
    assert.match(call(args, 1, caller).error, /failed to build/);
    const registry = join(home, ".agent-native/mods/apps");
    const records = readdirSync(registry);
    assert.equal(records.length, 1);
    const file = join(registry, records[0]);
    const saved = readFileSync(file, "utf8");
    const { root } = JSON.parse(saved);
    const stack = call(["status"], 0, root);
    const head = git(root, "rev-parse", "HEAD");
    const trees = git(root, "worktree", "list", "--porcelain");
    writeFileSync(rustc, "#!/bin/sh\necho rustc 1.94.0\n");
    assert.equal(call(["open", id, "--yes"], 1).error, first);
    assert.equal(call(args, 1).error, first);
    const plan = call([...args, "--plan"]);
    assert.equal(plan.installed, true);
    assert.equal(plan.warning, first);
    assert.equal(readFileSync(file, "utf8"), saved);
    assert.equal(git(root, "worktree", "list", "--porcelain"), trees);
    assert.equal(git(root, "rev-parse", "HEAD"), head);
    assert.equal(existsSync(join(home, "ran")), false);
    writeFileSync(rustc, "#!/bin/sh\necho rustc 1.95.0\n");
    env.BUILD_OK = "yes";
    env.EXPECTED_TOOLCHAIN = "1.96.0-test-host";
    const result = call(args);
    assert.equal(result.state, "closed");
    assert.equal(result.root, root);
    assert.equal(result.commit, stack.commit);
    assert.deepEqual(call(["status"], 0, root).mods, stack.mods);
    const launched = () => readFileSync(join(home, "ran"), "utf8").trim();
    assert.equal(launched(), "unset unset");
    assert.deepEqual(readdirSync(registry), records);
    assert.equal(call([...args, "--repo", repo]).state, "closed");
    assert.equal(launched(), "unset unset");
    env.RUSTUP_AUTO_INSTALL = "1";
    env.RUSTUP_TOOLCHAIN = env.EXPECTED_TOOLCHAIN = "my-toolchain";
    assert.equal(call(["open", id, "--foreground", "--yes"]).state, "closed");
    assert.equal(launched(), "my-toolchain 1");
  });

test("FigCraft upgrades old installs, isolates the build and opens only its own Cargo artifact", (t) => {
  if (process.platform === "win32")
    return t.skip("Uses POSIX fixture binaries");
  const { home, env, call, repo } = setup(t);
  const files = figCraftSources();
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(repo, path, ".."), { recursive: true });
    writeFileSync(join(repo, path), text);
  }
  git(repo, "add", ".");
  execFileSync("git", ["commit", "-qm", "Desktop sources"], { cwd: repo, env });
  git(home, "clone", "-q", "--bare", repo, "figcraft.git");
  env.GIT_CONFIG_VALUE_0 = "https://github.com/storytold/";
  mockRust(home, env);
  const app = call([
    "install",
    "storytold/figcraft@" + git(repo, "rev-parse", "HEAD"),
  ]);
  assert.deepEqual(app.setup, [
    "cargo",
    "build",
    "--release",
    "--locked",
    "-p",
    "figcraft",
  ]);
  assert.match(app.next, /an-mod open figcraft/);
  const registrations = join(home, ".agent-native/mods/apps");
  const file = join(registrations, readdirSync(registrations)[0]);
  const record = JSON.parse(readFileSync(file, "utf8"));
  writeFileSync(file, JSON.stringify({ ...record, launch: [], setup: [] }));
  const open = ["open", "figcraft", "--foreground"];
  env.PATH = home + ":/usr/bin:/bin";
  env.FIGCRAFT_CONFIG_DIR = join(home, "stock");
  env.FIGCRAFT_CONTROL_PORT = "1234";
  env.FIGCRAFT_BUILD_CHANNEL = "nightly-v1";
  env.CARGO_TARGET_DIR = join(home, "shared");
  const rustc = join(home, "rustc");
  writeFileSync(rustc, "#!/bin/sh\nexit 1\n", { mode: 0o755 });
  assert.match(call(open, 1).error, /Rust 1\.95.*https:\/\/rustup.rs/);
  writeFileSync(
    rustc,
    '#!/bin/sh\n[ "$RUSTUP_AUTO_INSTALL" = 0 ] && echo rustc 1.95.0\n',
  );
  writeFileSync(
    join(home, "cargo"),
    `#!/bin/sh
set -eu
if [ "$*" = "--version" ]; then echo "cargo 1.95.0"; exit 0; fi
[ "$*" = "build --release --locked -p figcraft --message-format=json-render-diagnostics" ]
[ "$FIGCRAFT_BUILD_CHANNEL" = stable ]
[ "$CARGO_TARGET_DIR" = "$PWD/target" ]
grep -q 'com.agentnative.myfigcraft' apps/figcraft/src/main.rs
grep -q 'com.agentnative.myfigcraft' crates/ui-egui/src/framework.rs
grep -q 'My FigCraft' crates/ui-egui/src/channel.rs
grep -q 'services::config_dir' apps/figcraft/src/main.rs
grep -q 'FIGCRAFT_CONFIG_DIR' apps/figcraft/src/services.rs
grep -q 'FIGCRAFT_CONFIG_DIR' crates/text/src/fontdb.rs
grep -q 'my-figcraft' crates/ui-egui/src/agents.rs
grep -q 'My FigCraft image edits' crates/engine/src/cmd/image.rs
grep -q 'my-figcraft-agent' crates/agent/src/session.rs
echo '{"reason":"compiler-artifact","target":{"name":"photocraft","kind":["bin"]},"executable":"/wrong"}'
mkdir -p target/release
cat > target/release/figcraft <<'FAKE'
#!/bin/sh
[ -z "$FIGCRAFT_CONTROL_PORT" ] || exit 2
printf '%s' "$FIGCRAFT_CONFIG_DIR" > "$HOME/ran"
FAKE
chmod +x target/release/figcraft
printf '{"reason":"compiler-artifact","target":{"name":"figcraft","kind":["bin"]},"executable":"%s"}\\n' "$ARTIFACT"
exit "$BUILD_STATUS"
`,
    { mode: 0o755 },
  );
  const common = join(app.root, ".git/agent-native");
  // The visible sibling source folder the build must stay inside.
  const cwd = join(app.root, "../figcraft-source");
  env.ARTIFACT = join(cwd, "target/release/figcraft");
  env.BUILD_STATUS = "1";
  assert.match(call(open, 1).error, /FigCraft failed to build/);
  assert.equal(existsSync(join(home, "ran")), false);
  env.BUILD_STATUS = "0";
  const result = call(open);
  assert.equal(result.state, "closed");
  assert.equal(result.cwd, cwd);
  assert.equal(
    readFileSync(join(home, "ran"), "utf8"),
    join(common, "figcraft/config"),
  );
  assert.equal(existsSync(env.FIGCRAFT_CONFIG_DIR), false);
  for (const [path, text] of Object.entries(files))
    assert.equal(readFileSync(join(app.root, path), "utf8"), text);
  if (process.platform === "darwin") {
    const plist = join(cwd, "target/My FigCraft.app/Contents/Info.plist");
    assert.match(readFileSync(plist, "utf8"), /com\.agentnative\.myfigcraft/);
  }
  assert.equal(call(open).state, "closed");
  const config = join(common, "figcraft/config");
  renameSync(config, config + ".old");
  symlinkSync(home, config);
  assert.match(call(open, 2).error, /redirected FigCraft folder/);
  rmSync(config);
  renameSync(config + ".old", config);
  env.ARTIFACT = join(home, "other");
  assert.match(call(open, 2).error, /outside its build directory/);
  writeFileSync(
    join(cwd, "crates/ui-egui/src/channel.rs"),
    "unrecognized identity",
  );
  assert.match(call(open, 2).error, /changed build identity/);
  writeFileSync(file, JSON.stringify({ ...record, setup: ["cargo", "run"] }));
  assert.match(call(open, 2).error, /Invalid figcraft command/);
});

test("Store links resolve like IDs, without treating lookalike domains as trusted", (t) => {
  const { call } = setup(t);
  for (const url of [
    "https://www.agent-native.com/apps/mods/simple-sidebar/?utm_source=github",
    "https://agent-native.com/apps/?tab=mods&mod=simple-sidebar",
  ])
    assert.deepEqual(
      call(["info", url]).mod,
      call(["info", "simple-sidebar"]).mod,
    );
  call(
    ["info", "https://agent-native.com.example.org/apps/mods/simple-sidebar"],
    2,
  );
  call(
    ["info", "https://agent-native.com/apps/?tab=mods&mod=inbox&mod=other"],
    2,
  );
});

test("startup edits require trust before running and withdrawal checks still apply", (t) => {
  const { call, mod, env, home } = setup(t, true);
  const root = call(["install", "example/fixture"]).root;
  const startup = mod("startup", "package.json");
  assert.match(
    call(["validate", startup]).checks.warnings.join(" "),
    /startup/,
  );
  call(["add", startup], 0, root);
  const error = call(["open", "fixture", "--foreground"], 2, home).error;
  assert.match(error, /trust the author/);
  assert.match(error, /startup/);
  assert.equal(existsSync(join(home, "ran")), false);
  call(["remove", "startup"], 0, root);
  const feature = mod("extra");
  const digest = hash(readFileSync(join(feature, "changes.patch")));
  env.FIXTURE_REVOCATIONS = JSON.stringify([digest]);
  assert.match(call(["add", feature], 2, root).error, /withdrawn/);
  assert.equal(call(["status"], 0, root).mods.length, 0);
  env.FIXTURE_REVOCATIONS = "[]";
  call(["add", feature], 0, root);
  assert.match(
    call(["open", "fixture", "--foreground"], 2, home).error,
    /Only continue if you trust the author/,
  );
  call(["open", "fixture", "--foreground", "--yes"], 0, home);
  // Finder shortcuts have no terminal. Consent only covers this exact stack.
  call(["open", "fixture", "--foreground"], 0, home);
  call(["add", mod("second", "README.md")], 0, root);
  assert.match(
    call(["open", "fixture", "--foreground"], 2, home).error,
    /Only continue if you trust the author/,
  );
  call(["remove", "second"], 0, root);
  env.FIXTURE_REVOCATIONS = JSON.stringify([digest]);
  assert.match(
    call(["open", "fixture", "--yes", "--foreground"], 2, home).error,
    /withdrawn/,
  );
  env.FIXTURE_REVOCATIONS = "offline";
  assert.match(
    call(["open", "fixture", "--yes", "--foreground"], 1, home).error,
    /Reconnect/,
  );
  call(["remove", "extra"], 0, root);
});

test("an unpinned native catalog app keeps editable source when no launcher exists", (t) => {
  const { call, env, home, mod } = setup(t, false, {
    "src-tauri/Cargo.toml": "# original\n",
  });
  env.AGENT_NATIVE_MODS_CATALOG = join(home, "catalog.json");
  writeFileSync(
    env.AGENT_NATIVE_MODS_CATALOG,
    JSON.stringify({
      schemaVersion: 1,
      repository: "BuilderIO/agent-native",
      mods: [],
      apps: [{ id: "fixture", name: "Native app", repo: "example/fixture" }],
    }),
  );
  const folder = mod("native", "src-tauri/Cargo.toml");
  const digest = hash(readFileSync(join(folder, "changes.patch")));
  const args = [
    "fixture",
    folder,
    "--dir",
    join(home, "apps"),
    "--expect-patch",
  ];
  assert.match(call([...args, "0".repeat(64)], 2).error, /changed/);
  assert.equal(existsSync(join(home, "apps", "fixture")), false);
  const result = call([...args, digest]);
  assert.equal(result.state, "source_ready");
  assert.equal(
    readFileSync(join(result.source, "src-tauri/Cargo.toml"), "utf8"),
    "native\n",
  );
  assert.equal(
    readFileSync(join(result.root, "src-tauri/Cargo.toml"), "utf8"),
    "# original\n",
  );
  assert.equal(existsSync(join(home, "ran")), false);
});

test("a GitHub app outside the catalog launches with a mod from a clean home", (t) => {
  const { call, mod, home, base, env } = setup(t, true);
  const folder = mod("unlisted");
  const dir = join(home, "unlisted-apps");
  const url = "https://github.com/example/fixture";
  const args = [url, folder, "--dir", dir, "--foreground"];
  assert.equal(call([...args, "--plan"]).repo, "example/fixture");
  assert.equal(existsSync(dir), false);
  assert.match(call(args, 2).error, /trust the author/);
  assert.equal(existsSync(join(home, "ran")), false);
  const result = call([...args, "--yes"]);
  assert.equal(
    readFileSync(join(result.source, "item.txt"), "utf8"),
    "unlisted\n",
  );
  assert.equal(readFileSync(join(home, "ran"), "utf8"), result.source);
  assert.equal(
    call(["fixture", folder, "--dir", dir, "--foreground"]).source,
    result.source,
  );
  assert.match(
    call(["example/other", folder, "--dir", dir], 2).error,
    /different repository/,
  );
  const pinned = "example/fixture@" + base;
  const run = ["app", pinned, "--dir", join(home, "direct"), "--foreground"];
  assert.match(call(run, 2).error, /github.com\/example\/fixture/);
  assert.equal(call([...run, "--yes"]).state, "closed");
  env.FIXTURE_REVOCATIONS = JSON.stringify([base]);
  assert.match(call([...run, "--yes"], 2).error, /withdrawn/);
});
test("add can fetch an unlisted app without running it", (t) => {
  const { home, mod, call } = setup(t, true);
  const dir = join(home, "auto");
  const args = ["add", mod("tweak"), "--dir", dir];
  assert.equal(call([...args, "--plan"]).install, true);
  assert.equal(existsSync(dir), false);
  call(args);
  assert.equal(
    call(["status", "--repo", "fixture", "--dir", dir]).mods[0].id,
    "tweak",
  );
  assert.equal(existsSync(join(home, "ran")), false);
});

test("a Desktop handoff binds both the GitHub app revision and mod bytes", (t) => {
  const { call, mod, home, base } = setup(t, true);
  const folder = mod("pinned");
  const dir = join(home, "pinned-apps");
  const args = [folder, "--dir", dir, "--foreground", "--yes"];
  const repo = "example/fixture@";
  assert.match(call([repo + "main", ...args], 2).error, /different repository/);
  assert.match(
    call([repo + base, ...args, "--expect-patch", "a".repeat(64)], 2).error,
    /mod changed/,
  );
  assert.equal(existsSync(dir), false);
  const result = call([repo + base, ...args]);
  assert.equal(
    readFileSync(join(result.source, "item.txt"), "utf8"),
    "pinned\n",
  );
  assert.match(
    call([repo + "f".repeat(40), ...args], 2).error,
    /differs from the pinned source/,
  );
});
