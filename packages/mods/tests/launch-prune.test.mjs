import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  symlinkSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { pruneUnusedLaunchCopies } from "../src/apps.ts";
import { rootOf } from "../src/runtime.ts";

const cli = join(import.meta.dirname, "..", "src", "cli.ts");
const gitEnv = {
  GIT_AUTHOR_NAME: "Test",
  GIT_AUTHOR_EMAIL: "test@example.com",
  GIT_COMMITTER_NAME: "Test",
  GIT_COMMITTER_EMAIL: "test@example.com",
};

function git(cwd, ...args) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    env: { ...process.env, ...gitEnv },
  }).trim();
}

function setupFixture(t) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "an-mods-prune-")));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const home = join(root, "home");
  const repo = join(root, "app");
  mkdirSync(home, { recursive: true });
  mkdirSync(repo, { recursive: true });
  git(repo, "init", "-b", "main");
  writeFileSync(join(repo, "item.txt"), "base\n");
  writeFileSync(join(repo, "other.txt"), "base\n");
  git(repo, "add", "-A");
  git(repo, "commit", "-m", "base");
  const base = git(repo, "rev-parse", "HEAD");
  const env = {
    ...process.env,
    ...gitEnv,
    HOME: home,
    USERPROFILE: home,
    T3CODE_HOME: join(home, ".agent-native-desktop"),
    AGENT_NATIVE_APPS_DIR: "",
    GIT_CONFIG_GLOBAL: "/dev/null",
  };

  function makeMod(id, file = "item.txt", content = id + "\n") {
    const dir = join(root, "mod-" + id);
    mkdirSync(dir, { recursive: true });
    const filePath = join(repo, file);
    const original = execFileSync("git", ["show", "HEAD:" + file], {
      cwd: repo,
      encoding: "utf8",
    });
    writeFileSync(filePath, content);
    const patch = execFileSync("git", ["diff", "--full-index"], {
      cwd: repo,
      encoding: "utf8",
    });
    writeFileSync(filePath, original);
    writeFileSync(
      join(dir, "mod.json"),
      JSON.stringify({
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
          checks: [{ file, includes: id }],
        },
      }),
    );
    writeFileSync(join(dir, "README.md"), "# " + id + "\n");
    writeFileSync(join(dir, "changes.patch"), patch);
    return dir;
  }

  function call(args, expected = 0) {
    const res = spawnSync(process.execPath, [cli, ...args, "--json"], {
      cwd: repo,
      env,
      encoding: "utf8",
    });
    assert.equal(res.status, expected, res.stderr || res.stdout);
    return JSON.parse(res.stdout);
  }

  function createLaunchCopy(commit, extraFile = "target/release/app-bin") {
    const { common } = rootOf(repo);
    const launchDir = join(common, "agent-native", "launch", commit);
    mkdirSync(join(common, "agent-native", "launch"), { recursive: true });
    git(repo, "worktree", "add", "--detach", launchDir, commit);
    const artifact = join(launchDir, extraFile);
    mkdirSync(join(artifact, ".."), { recursive: true });
    writeFileSync(artifact, "compiled-binary-payload\n");
    return launchDir;
  }

  return { root, home, repo, base, env, makeMod, call, createLaunchCopy };
}

test("removing the last mod prunes unused compiled launch copies and states app stays installed", (t) => {
  const { repo, makeMod, call, createLaunchCopy } = setupFixture(t);
  const modDir = makeMod("first");
  const added = call(["add", modDir, "--repo", repo]);
  const launchDir = createLaunchCopy(added.commit);
  const { common } = rootOf(repo);
  const vscodeMarker = join(
    common,
    "agent-native",
    "vscode",
    "built",
    added.commit,
  );
  mkdirSync(join(vscodeMarker, ".."), { recursive: true });
  writeFileSync(vscodeMarker, "true\n");
  assert.equal(existsSync(launchDir), true);

  const removed = call(["remove", "first", "--repo", repo]);
  assert.deepEqual(removed.mods, []);
  assert.match(removed.next, /app itself stays installed/i);
  assert.equal(existsSync(repo), true);
  assert.equal(existsSync(launchDir), false);
  assert.equal(existsSync(vscodeMarker), false);
  assert.equal(
    git(repo, "worktree", "list", "--porcelain").includes(added.commit),
    false,
  );
});

test("removing a non-last mod keeps existing launch copies intact", (t) => {
  const { repo, makeMod, call, createLaunchCopy } = setupFixture(t);
  const firstMod = makeMod("first", "item.txt", "first\n");
  const secondMod = makeMod("second", "other.txt", "second\n");
  const one = call(["add", firstMod, "--repo", repo]);
  const launchOne = createLaunchCopy(one.commit);
  const two = call(["add", secondMod, "--repo", repo]);
  const launchTwo = createLaunchCopy(two.commit);

  const removed = call(["remove", "second", "--repo", repo]);
  assert.equal(removed.mods.length, 1);
  assert.equal(existsSync(launchOne), true);
  assert.equal(existsSync(launchTwo), true);
});

test("removing the last mod preserves a launch copy used by a running app (argv and cwd)", async (t) => {
  if (process.platform !== "darwin" && process.platform !== "linux") {
    return t.skip("Running-process inspection requires macOS or Linux");
  }
  const { repo, makeMod, call, createLaunchCopy } = setupFixture(t);
  const firstMod = makeMod("first", "item.txt", "first\n");
  const secondMod = makeMod("second", "other.txt", "second\n");
  const one = call(["add", firstMod, "--repo", repo]);
  const unusedLaunch = createLaunchCopy(one.commit);
  const two = call(["add", secondMod, "--repo", repo]);
  const runningLaunch = createLaunchCopy(two.commit);

  // Case A: running process references a binary path inside the launch copy.
  const procByArgv = spawn(
    process.execPath,
    [
      "-e",
      "process.stdout.write('ready'); setTimeout(() => {}, 60000)",
      join(runningLaunch, "target", "My App"),
    ],
    { stdio: ["ignore", "pipe", "ignore"] },
  );
  await once(procByArgv.stdout, "data");
  t.after(() => {
    try {
      procByArgv.kill("SIGKILL");
    } catch {}
  });

  const removed = call(["remove", "first", "second", "--repo", repo]);
  assert.deepEqual(removed.mods, []);
  assert.match(removed.next, /app itself stays installed/i);
  assert.equal(existsSync(unusedLaunch), false);
  assert.equal(existsSync(runningLaunch), true);

  procByArgv.kill("SIGKILL");

  // Case B: running process has cwd inside the launch copy (not in argv).
  const procByCwd = spawn(
    process.execPath,
    ["-e", "process.stdout.write('ready'); setTimeout(() => {}, 60000)"],
    {
      cwd: runningLaunch,
      stdio: ["ignore", "pipe", "ignore"],
    },
  );
  await once(procByCwd.stdout, "data");
  t.after(() => {
    try {
      procByCwd.kill("SIGKILL");
    } catch {}
  });
  const whileCwdRunning = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
  });
  assert.deepEqual(whileCwdRunning.pruned, []);
  assert.equal(existsSync(runningLaunch), true);

  procByCwd.kill("SIGKILL");
});

test("pruneUnusedLaunchCopies fails closed when process inspection fails and protects zed built copies", (t) => {
  const { repo, makeMod, call, createLaunchCopy } = setupFixture(t);
  const modDir = makeMod("first");
  const added = call(["add", modDir, "--repo", repo]);
  const launchDir = createLaunchCopy(added.commit);
  const { common } = rootOf(repo);
  const zedDir = join(common, "agent-native", "zed", "built", added.commit);
  mkdirSync(join(zedDir, "My Editor.app", "Contents", "MacOS"), {
    recursive: true,
  });
  writeFileSync(
    join(zedDir, "My Editor.app", "Contents", "MacOS", "my-editor"),
    "bin\n",
  );
  writeFileSync(
    join(zedDir, "My Editor.app", "Contents", "Info.plist"),
    "<plist><string>com.agentnative.myeditor</string></plist>\n",
  );

  // Simulate another commit so added.commit is unreferenced.
  const removed = call(["remove", "first", "--repo", repo]);
  assert.equal(existsSync(launchDir), false);
  assert.equal(existsSync(zedDir), false);

  // Recreate launch + zed copy to verify fail-closed and running-Zed protection.
  const recreated = createLaunchCopy(added.commit);
  mkdirSync(join(zedDir, "My Editor.app", "Contents", "MacOS"), {
    recursive: true,
  });
  writeFileSync(
    join(zedDir, "My Editor.app", "Contents", "Info.plist"),
    "<plist><string>com.agentnative.myeditor</string></plist>\n",
  );

  const failClosed = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => undefined,
  });
  assert.deepEqual(failClosed.pruned, []);
  assert.equal(existsSync(recreated), true);
  assert.equal(existsSync(zedDir), true);

  const zedRunning = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => ({
      commands: [
        join(zedDir, "My Editor.app", "Contents", "MacOS", "my-editor") +
          " --user-data-dir /tmp/data",
      ],
      cwds: [],
    }),
  });
  assert.deepEqual(zedRunning.pruned, []);
  assert.equal(existsSync(recreated), true);
  assert.equal(existsSync(zedDir), true);

  const clean = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => ({ commands: [], cwds: [] }),
  });
  assert.deepEqual(clean.pruned, [added.commit]);
  assert.equal(existsSync(recreated), false);
  assert.equal(existsSync(zedDir), false);
});

test("removing the last mod preserves a launch copy pointed to by another install", (t) => {
  const { root, repo, makeMod, call, createLaunchCopy } = setupFixture(t);
  const modDir = makeMod("first");
  const added = call(["add", modDir, "--repo", repo]);
  const launchDir = createLaunchCopy(added.commit);

  // Create a second install (linked worktree sharing the same common dir)
  // that points directly at the modded commit.
  const secondInstall = join(root, "second-install");
  git(repo, "worktree", "add", "--detach", secondInstall, added.commit);

  const removed = call(["remove", "first", "--repo", repo]);
  assert.deepEqual(removed.mods, []);
  assert.match(removed.next, /app itself stays installed/i);
  assert.equal(existsSync(launchDir), true);

  // Also verify another branch's mod ref protects the launch copy even after
  // the second worktree moves off that commit.
  const otherRef = "refs/heads/agent-native/mods/0123456789abcdef";
  git(repo, "update-ref", otherRef, added.commit);
  git(repo, "worktree", "remove", "--force", secondInstall);

  const protectedByRef = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => ({ commands: [], cwds: [] }),
  });
  assert.deepEqual(protectedByRef.pruned, []);
  assert.equal(existsSync(launchDir), true);

  // Once no other install or mod ref points to it, pruning deletes it.
  git(repo, "update-ref", "-d", otherRef);
  const prunedNow = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => ({ commands: [], cwds: [] }),
  });
  assert.deepEqual(prunedNow.pruned, [added.commit]);
  assert.equal(existsSync(launchDir), false);
});

test("pruneUnusedLaunchCopies ignores symlinks and non-launcher directories", (t) => {
  const { root, repo, makeMod, call } = setupFixture(t);
  const modDir = makeMod("first");
  const added = call(["add", modDir, "--repo", repo]);
  const removed = call(["remove", "first", "--repo", repo]);
  const { common } = rootOf(repo);
  const launchRoot = join(common, "agent-native", "launch");
  mkdirSync(launchRoot, { recursive: true });

  // Case 1: symlink inside launch/ pointing outside must never be followed or deleted.
  const outsideTarget = join(root, "outside-keep");
  mkdirSync(outsideTarget, { recursive: true });
  writeFileSync(join(outsideTarget, "important.txt"), "keep\n");
  const symlinkCommit = "a".repeat(40);
  symlinkSync(outsideTarget, join(launchRoot, symlinkCommit));

  // Case 2: plain directory under launch/ that is not a launcher-created git worktree.
  const foreignCommit = "b".repeat(40);
  const foreignDir = join(launchRoot, foreignCommit);
  mkdirSync(foreignDir, { recursive: true });
  writeFileSync(join(foreignDir, "user-file.txt"), "keep\n");

  // Case 3: zed/built directory without our My Editor bundle identifier.
  const foreignZed = join(common, "agent-native", "zed", "built", added.commit);
  mkdirSync(foreignZed, { recursive: true });
  writeFileSync(join(foreignZed, "notes.txt"), "keep\n");

  const result = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => ({ commands: [], cwds: [] }),
  });
  assert.deepEqual(result.pruned, []);
  assert.equal(existsSync(join(outsideTarget, "important.txt")), true);
  assert.equal(existsSync(join(foreignDir, "user-file.txt")), true);
  assert.equal(existsSync(join(foreignZed, "notes.txt")), true);
});

test("pruneUnusedLaunchCopies keeps launch copies when registry state is unreadable", (t) => {
  const { home, repo, makeMod, call, createLaunchCopy } = setupFixture(t);
  const modDir = makeMod("first");
  const added = call(["add", modDir, "--repo", repo]);
  const launchDir = createLaunchCopy(added.commit);
  const appsDir = join(home, ".agent-native", "mods", "apps");
  mkdirSync(appsDir, { recursive: true });
  writeFileSync(join(appsDir, "corrupt.json"), "{not-valid-json");

  const removed = call(["remove", "first", "--repo", repo]);
  assert.deepEqual(removed.mods, []);
  assert.equal(existsSync(launchDir), true);

  rmSync(join(appsDir, "corrupt.json"));
  const removedAgain = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => ({ commands: [], cwds: [] }),
  });
  assert.deepEqual(removedAgain.pruned, [added.commit]);
  assert.equal(existsSync(launchDir), false);
});
