import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { hostname, tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { prepareLaunchWorktree, pruneUnusedLaunchCopies } from "../src/apps.ts";
import { rootOf } from "../src/runtime.ts";

const cli = join(import.meta.dirname, "..", "src", "cli.ts");
const posixProcessInspection =
  process.platform === "darwin" || process.platform === "linux";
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

  function createLauncherCopy(commit, extraFile = "target/release/app-bin") {
    const prepared = prepareLaunchWorktree(repo, commit);
    prepared.release();
    const artifact = join(prepared.cwd, extraFile);
    mkdirSync(join(artifact, ".."), { recursive: true });
    writeFileSync(artifact, "compiled-binary-payload\n");
    return prepared.cwd;
  }

  return { root, home, repo, base, env, makeMod, call, createLauncherCopy };
}

test("removing the last mod prunes launcher-owned unused launch copies and states app stays installed", (t) => {
  if (!posixProcessInspection) {
    return t.skip("Live process inspection requires macOS or Linux");
  }
  const { repo, makeMod, call, createLauncherCopy } = setupFixture(t);
  const modDir = makeMod("first");
  const added = call(["add", modDir, "--repo", repo]);
  const launchDir = createLauncherCopy(added.commit);
  const { common } = rootOf(repo);
  const receiptFile = join(
    common,
    "agent-native",
    "launch-owners",
    added.commit + ".json",
  );
  assert.equal(existsSync(launchDir), true);
  assert.equal(existsSync(receiptFile), true);

  const removed = call(["remove", "first", "--repo", repo]);
  assert.deepEqual(removed.mods, []);
  assert.match(removed.next, /app itself stays installed/i);
  assert.equal(existsSync(repo), true);
  assert.equal(existsSync(launchDir), false);
  assert.equal(existsSync(receiptFile), false);
  assert.equal(
    git(repo, "worktree", "list", "--porcelain").includes(added.commit),
    false,
  );
});

test("removing a non-last mod keeps existing launch copies intact", (t) => {
  const { repo, makeMod, call, createLauncherCopy } = setupFixture(t);
  const firstMod = makeMod("first", "item.txt", "first\n");
  const secondMod = makeMod("second", "other.txt", "second\n");
  const one = call(["add", firstMod, "--repo", repo]);
  const launchOne = createLauncherCopy(one.commit);
  const two = call(["add", secondMod, "--repo", repo]);
  const launchTwo = createLauncherCopy(two.commit);

  const removed = call(["remove", "second", "--repo", repo]);
  assert.equal(removed.mods.length, 1);
  assert.equal(existsSync(launchOne), true);
  assert.equal(existsSync(launchTwo), true);
});

test("removing the last mod preserves a launch copy used by a running app (argv and cwd)", async (t) => {
  if (!posixProcessInspection) {
    return t.skip("Running-process inspection requires macOS or Linux");
  }
  const { repo, makeMod, call, createLauncherCopy } = setupFixture(t);
  const firstMod = makeMod("first", "item.txt", "first\n");
  const secondMod = makeMod("second", "other.txt", "second\n");
  const one = call(["add", firstMod, "--repo", repo]);
  const unusedLaunch = createLauncherCopy(one.commit);
  const two = call(["add", secondMod, "--repo", repo]);
  const runningLaunch = createLauncherCopy(two.commit);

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
  t.after(() => {
    try {
      procByArgv.kill("SIGKILL");
    } catch {}
  });
  await once(procByArgv.stdout, "data");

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
  t.after(() => {
    try {
      procByCwd.kill("SIGKILL");
    } catch {}
  });
  await once(procByCwd.stdout, "data");

  const whileCwdRunning = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
  });
  assert.deepEqual(whileCwdRunning.pruned, []);
  assert.equal(existsSync(runningLaunch), true);

  procByCwd.kill("SIGKILL");
});

test("pruneUnusedLaunchCopies fails closed on process-check failure and protects active launches", (t) => {
  const { repo, makeMod, call, createLauncherCopy } = setupFixture(t);
  const modDir = makeMod("first");
  const added = call(["add", modDir, "--repo", repo]);
  const prepared = prepareLaunchWorktree(repo, added.commit);
  t.after(() => prepared.release());
  const launchDir = prepared.cwd;

  // Active launch handle is still open: remove must keep launchDir.
  const removed = call(["remove", "first", "--repo", repo]);
  assert.deepEqual(removed.mods, []);
  assert.equal(existsSync(launchDir), true);

  // Release active launch, but fail process inspection: must still fail closed.
  prepared.release();
  const failClosed = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => undefined,
  });
  assert.deepEqual(failClosed.pruned, []);
  assert.equal(existsSync(launchDir), true);

  // Unverifiable active-launch marker from another host also preserves the copy.
  const { common } = rootOf(repo);
  const foreignActive = join(
    common,
    "agent-native",
    "launch-active",
    "foreign.json",
  );
  writeFileSync(
    foreignActive,
    JSON.stringify({
      schemaVersion: 1,
      commit: added.commit,
      pid: 999999,
      host: hostname() + "-other",
      boot: "other-boot",
    }),
  );
  const activeKept = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => ({ commands: [], cwds: [] }),
  });
  assert.deepEqual(activeKept.pruned, []);
  assert.equal(existsSync(launchDir), true);

  rmSync(foreignActive);
  const clean = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => ({ commands: [], cwds: [] }),
  });
  assert.deepEqual(clean.pruned, [added.commit]);
  assert.equal(existsSync(launchDir), false);

  // Also ensure a fresh createLauncherCopy still works cleanly after prune.
  const recreated = createLauncherCopy(added.commit);
  assert.equal(existsSync(recreated), true);
});

test("removing the last mod preserves launch copies pointed to by another worktree, branch ref, or Desktop install", (t) => {
  const { root, home, repo, makeMod, call, createLauncherCopy } =
    setupFixture(t);
  const modDir = makeMod("first");
  const added = call(["add", modDir, "--repo", repo]);
  const launchDir = createLauncherCopy(added.commit);

  // 1. Linked worktree pointing to the modded commit protects launchDir.
  const secondInstall = join(root, "second-install");
  git(repo, "worktree", "add", "--detach", secondInstall, added.commit);

  const removed = call(["remove", "first", "--repo", repo]);
  assert.deepEqual(removed.mods, []);
  assert.match(removed.next, /app itself stays installed/i);
  assert.equal(existsSync(launchDir), true);

  // 2. Another branch's mod ref protects launchDir after secondInstall is removed.
  const otherRef = "refs/heads/agent-native/mods/0123456789abcdef";
  git(repo, "update-ref", otherRef, added.commit);
  git(repo, "worktree", "remove", "--force", secondInstall);

  const protectedByRef = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => ({ commands: [], cwds: [] }),
  });
  assert.deepEqual(protectedByRef.pruned, []);
  assert.equal(existsSync(launchDir), true);
  git(repo, "update-ref", "-d", otherRef);

  // 3. A Desktop-registered git worktree under .agent-native-desktop protects its commit.
  const desktopBase = join(
    home,
    ".agent-native-desktop",
    "userdata",
    "launcher-packages",
    "fixture",
  );
  mkdirSync(desktopBase, { recursive: true });
  const desktopCheckout = join(desktopBase, "checkout");
  git(repo, "worktree", "add", "--detach", desktopCheckout, added.commit);
  writeFileSync(
    join(desktopBase, "installed.json"),
    JSON.stringify({ id: "fixture", name: "Fixture", root: desktopCheckout }),
  );

  // Re-add and remove via CLI with T3CODE_HOME pointing at this Desktop home.
  const readded = call(["add", modDir, "--repo", repo]);
  assert.equal(existsSync(launchDir), true);
  const removedWithDesktop = call(["remove", "first", "--repo", repo]);
  assert.deepEqual(removedWithDesktop.mods, []);
  assert.equal(existsSync(launchDir), true);

  // Cleanup Desktop worktree and verify prune now removes launchDir.
  git(repo, "worktree", "remove", "--force", desktopCheckout);
  rmSync(desktopBase, { recursive: true, force: true });
  const prunedNow = pruneUnusedLaunchCopies(repo, {
    keepCommit: readded.commit,
    runningProcesses: () => ({ commands: [], cwds: [] }),
  });
  assert.deepEqual(prunedNow.pruned, [added.commit]);
  assert.equal(existsSync(launchDir), false);
});

test("pruneUnusedLaunchCopies preserves locked, legacy unverified, mismatched, symlinked, and unrelated stale worktrees", (t) => {
  const { root, repo, base, makeMod, call, createLauncherCopy } =
    setupFixture(t);
  const modDir = makeMod("first");
  const added = call(["add", modDir, "--repo", repo]);
  const removed = call(["remove", "first", "--repo", repo]);
  const { common } = rootOf(repo);
  const launchRoot = join(common, "agent-native", "launch");
  mkdirSync(launchRoot, { recursive: true });

  // 1. Symlink inside launch/ pointing outside must never be followed or deleted.
  const outsideTarget = join(root, "outside-keep");
  mkdirSync(outsideTarget, { recursive: true });
  writeFileSync(join(outsideTarget, "important.txt"), "keep\n");
  symlinkSync(outsideTarget, join(launchRoot, "a".repeat(40)));

  // 2. Plain directory under launch/ without worktree or ownership receipt.
  const foreignDir = join(launchRoot, "b".repeat(40));
  mkdirSync(foreignDir, { recursive: true });
  writeFileSync(join(foreignDir, "user-file.txt"), "keep\n");

  // 3. Manually created detached worktree (no launcher ownership receipt) -> preserved.
  const manualLaunch = join(launchRoot, added.commit);
  git(repo, "worktree", "add", "--detach", manualLaunch, added.commit);

  // 4. Unrelated temporarily unavailable worktree registration must NOT be pruned.
  const stalePath = join(root, "offline-drive-worktree");
  git(repo, "worktree", "add", "--detach", stalePath, base);
  rmSync(stalePath, { recursive: true, force: true });

  const pass1 = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => ({ commands: [], cwds: [] }),
  });
  assert.deepEqual(pass1.pruned, []);
  assert.equal(existsSync(join(outsideTarget, "important.txt")), true);
  assert.equal(existsSync(join(foreignDir, "user-file.txt")), true);
  assert.equal(existsSync(manualLaunch), true);
  assert.equal(
    git(repo, "worktree", "list", "--porcelain").includes(
      "offline-drive-worktree",
    ),
    true,
  );

  // 5. Locked launcher-owned worktree must be preserved (no rmSync fallback).
  git(repo, "worktree", "remove", "--force", manualLaunch);
  const lockedLaunch = createLauncherCopy(added.commit);
  git(repo, "worktree", "lock", lockedLaunch);

  const passLocked = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => ({ commands: [], cwds: [] }),
  });
  assert.deepEqual(passLocked.pruned, []);
  assert.equal(existsSync(lockedLaunch), true);

  // 6. Unlocked launcher-owned worktree whose HEAD no longer matches directory name -> preserved.
  git(repo, "worktree", "unlock", lockedLaunch);
  git(lockedLaunch, "checkout", "--detach", base);
  const passMismatch = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => ({ commands: [], cwds: [] }),
  });
  assert.deepEqual(passMismatch.pruned, []);
  assert.equal(existsSync(lockedLaunch), true);

  // Restore exact HEAD -> now prunes cleanly while keeping unrelated stale worktree intact.
  git(lockedLaunch, "checkout", "--detach", added.commit);
  const passClean = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => ({ commands: [], cwds: [] }),
  });
  assert.deepEqual(passClean.pruned, [added.commit]);
  assert.equal(existsSync(lockedLaunch), false);
  assert.equal(
    git(repo, "worktree", "list", "--porcelain").includes(
      "offline-drive-worktree",
    ),
    true,
  );
});

test("pruneUnusedLaunchCopies keeps launch copies when registry state is unreadable", (t) => {
  const { home, repo, makeMod, call, createLauncherCopy } = setupFixture(t);
  const modDir = makeMod("first");
  const added = call(["add", modDir, "--repo", repo]);
  const launchDir = createLauncherCopy(added.commit);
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
