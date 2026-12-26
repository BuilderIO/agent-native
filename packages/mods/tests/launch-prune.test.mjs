import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import {
  chmodSync,
  cpSync,
  existsSync,
  linkSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { hostname, tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  collectRunningUsage,
  executeVerifiedDeletionPlan,
  parseCargoBuildMessages,
  parsePsSnapshot,
  prepareLaunchWorktree,
  pruneUnusedLaunchCopies,
  publishExclusiveFile,
  reconcileLinuxProcCoverage,
  reconcileMacLsofOutput,
  retireOwnedJsonFile,
} from "../src/apps.ts";
import { rootOf, withLease } from "../src/runtime.ts";
import {
  captureVerifiedScratchIndex,
  removeVerifiedLeaseScratchIndex,
  verifyScratchIndexUnchanged,
} from "../src/transaction.ts";

const cli = join(import.meta.dirname, "..", "src", "cli.ts");
const liveProcessInspection = collectRunningUsage() !== undefined;
const gitEnv = {
  GIT_AUTHOR_NAME: "Test",
  GIT_AUTHOR_EMAIL: "test@example.com",
  GIT_COMMITTER_NAME: "Test",
  GIT_COMMITTER_EMAIL: "test@example.com",
};

const stockProductJson = {
  nameShort: "Code - OSS",
  nameLong: "Code - OSS",
  applicationName: "code-oss",
  dataFolderName: ".vscode-oss",
  sharedDataFolderName: ".vscode-oss-shared",
  darwinBundleIdentifier: "com.visualstudio.code.oss",
};

const brandedProductJson = {
  nameShort: "My Code",
  nameLong: "My Code",
  applicationName: "my-code",
  dataFolderName: ".my-code",
  sharedDataFolderName: ".my-code-shared",
  darwinBundleIdentifier: "com.agentnative.mycode",
};

function git(cwd, ...args) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    env: { ...process.env, ...gitEnv },
  }).trim();
}

function setupFixture(t, extraFiles = {}, extraModes = {}) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "an-mods-prune-")));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const home = join(root, "home");
  const repo = join(root, "app");
  mkdirSync(home, { recursive: true });
  mkdirSync(repo, { recursive: true });
  git(repo, "init", "-b", "main");
  writeFileSync(join(repo, ".gitignore"), ".env\ntarget/\n");
  writeFileSync(join(repo, "item.txt"), "base\n");
  writeFileSync(join(repo, "other.txt"), "base\n");
  writeFileSync(
    join(repo, "product.json"),
    JSON.stringify(stockProductJson, null, 2) + "\n",
  );
  for (const [rel, content] of Object.entries(extraFiles)) {
    mkdirSync(join(repo, rel, ".."), { recursive: true });
    writeFileSync(join(repo, rel), content);
    if (process.platform !== "win32" && extraModes[rel] !== undefined) {
      chmodSync(join(repo, rel), extraModes[rel]);
    }
  }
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

  function createLauncherCopy(
    commit,
    extraFile = process.platform === "win32"
      ? "target/release/app-bin.exe"
      : "target/release/app-bin",
  ) {
    const prepared = prepareLaunchWorktree(repo, commit);
    const artifact = join(prepared.cwd, extraFile);
    mkdirSync(join(artifact, ".."), { recursive: true });
    writeFileSync(artifact, "compiled-binary-payload\n");
    if (process.platform !== "win32") chmodSync(artifact, 0o755);
    if (extraFile.startsWith("target/")) {
      writeFileSync(
        join(prepared.cwd, "target", "CACHEDIR.TAG"),
        "Signature: 8a477f597d28d172789f06886806bc55\n",
      );
    }
    prepared.recordArtifacts(
      extraFile.startsWith("target/")
        ? {
            kind: "cargo",
            reportedFiles: [artifact],
            buildScriptOutDirs: [],
          }
        : { kind: "none" },
    );
    prepared.release();
    return prepared.cwd;
  }

  return { root, home, repo, base, env, makeMod, call, createLauncherCopy };
}

test("removing the last mod prunes launcher-owned unused launch copies and states app stays installed", (t) => {
  const { repo, makeMod, call, createLauncherCopy } = setupFixture(t);
  const modDir = makeMod("first");
  const added = call(["add", modDir, "--repo", repo]);
  let launchDir = createLauncherCopy(added.commit);
  // Exact launcher branding transform of product.json is recognized as launcher-owned and prunes cleanly.
  writeFileSync(
    join(launchDir, "product.json"),
    JSON.stringify(brandedProductJson, null, 2) + "\n",
  );
  const { common } = rootOf(repo);
  const receiptFile = join(
    common,
    "agent-native",
    "launch-owners",
    added.commit + ".json",
  );
  const receiptData = JSON.parse(readFileSync(receiptFile, "utf8"));
  const artifactManifestFile = join(
    common,
    "agent-native",
    "launch-owners",
    added.commit + "-" + receiptData.generation + ".artifacts.json",
  );
  assert.equal(existsSync(launchDir), true);
  assert.equal(existsSync(receiptFile), true);
  assert.equal(existsSync(artifactManifestFile), true);

  const removed = call(["remove", "first", "--repo", repo]);
  assert.deepEqual(removed.mods, []);
  assert.match(removed.next, /app itself stays installed/i);
  assert.equal(existsSync(repo), true);

  if (!liveProcessInspection) {
    // When full same-user process inspection is unavailable (e.g. Windows or a host with an
    // uninspectable same-user process), live `remove` fails closed and preserves the copy.
    assert.equal(existsSync(launchDir), true);
    assert.equal(existsSync(receiptFile), true);
    assert.equal(existsSync(artifactManifestFile), true);
    const pruned = pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    });
    assert.deepEqual(pruned.pruned, [added.commit]);
  }

  assert.equal(existsSync(launchDir), false);
  assert.equal(existsSync(receiptFile), false);
  assert.equal(existsSync(artifactManifestFile), false);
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
  const { repo, makeMod, call, createLauncherCopy } = setupFixture(t);
  const firstMod = makeMod("first", "item.txt", "first\n");
  const secondMod = makeMod("second", "other.txt", "second\n");
  const one = call(["add", firstMod, "--repo", repo]);
  const unusedLaunch = createLauncherCopy(one.commit);
  const two = call(["add", secondMod, "--repo", repo]);
  const runningLaunch = createLauncherCopy(two.commit);

  if (liveProcessInspection) {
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
    return;
  }

  // Fallback when the host OS prevents full same-user process inspection (e.g. non-dumpable
  // process on Linux CI or Windows): verify live remove fails closed and argv/cwd matching works.
  const removed = call(["remove", "first", "second", "--repo", repo]);
  assert.deepEqual(removed.mods, []);
  assert.match(removed.next, /app itself stays installed/i);
  assert.equal(existsSync(unusedLaunch), true);
  assert.equal(existsSync(runningLaunch), true);

  const byArgv = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => ({
      commands: [join(runningLaunch, "target", "My App")],
      cwds: [],
    }),
  });
  assert.deepEqual(byArgv.pruned, [one.commit]);
  assert.equal(existsSync(unusedLaunch), false);
  assert.equal(existsSync(runningLaunch), true);

  const byFlagArgv = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => ({
      commands: ["clang -I" + join(runningLaunch, "include") + " main.c"],
      cwds: [],
    }),
  });
  assert.deepEqual(byFlagArgv.pruned, []);
  assert.equal(existsSync(runningLaunch), true);

  const byCwd = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => ({
      commands: [],
      cwds: [runningLaunch],
    }),
  });
  assert.deepEqual(byCwd.pruned, []);
  assert.equal(existsSync(runningLaunch), true);
});

test("pruneUnusedLaunchCopies fails closed on process-check failure and protects active launches", (t) => {
  const { repo, makeMod, call } = setupFixture(t);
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

  // Process inspection succeeding on first check but failing on post-quarantine recheck must restore and keep.
  let calls = 0;
  const secondCheckFails = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => {
      calls += 1;
      return calls === 1 ? { commands: [], cwds: [] } : undefined;
    },
  });
  assert.deepEqual(secondCheckFails.pruned, []);
  assert.equal(existsSync(launchDir), true);

  // Unverifiable active-launch marker from another host also preserves the copy.
  const { common } = rootOf(repo);
  const foreignActive = join(
    common,
    "agent-native",
    "launch-active",
    added.commit + "-999999-00000000-0000-4000-8000-000000000001.json",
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
});

test("removing the last mod preserves launch copies pointed to by another worktree, branch ref, or Desktop install", (t) => {
  const { root, home, repo, env, makeMod, call, createLauncherCopy } =
    setupFixture(t);
  const firstMod = makeMod("first", "item.txt", "first\n");
  const secondMod = makeMod("second", "other.txt", "second\n");
  const one = call(["add", firstMod, "--repo", repo]);
  const launchOne = createLauncherCopy(one.commit);
  const two = call(["add", secondMod, "--repo", repo]);

  // 1. Linked worktree pointing to commit one protects launchOne.
  const secondInstall = join(root, "second-install");
  git(repo, "worktree", "add", "--detach", secondInstall, one.commit);

  const removed = call(["remove", "first", "second", "--repo", repo]);
  assert.deepEqual(removed.mods, []);
  assert.match(removed.next, /app itself stays installed/i);
  assert.equal(existsSync(launchOne), true);

  // 2. Another branch's mod ref protects launchOne after secondInstall is removed.
  const otherRef = "refs/heads/agent-native/mods/0123456789abcdef";
  git(repo, "update-ref", otherRef, one.commit);
  git(repo, "worktree", "remove", "--force", secondInstall);

  const protectedByRef = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => ({ commands: [], cwds: [] }),
  });
  assert.deepEqual(protectedByRef.pruned, []);
  assert.equal(existsSync(launchOne), true);
  git(repo, "update-ref", "-d", otherRef);

  // 3. Isolated Desktop registry check: an unreadable non-worktree Desktop registration fails closed
  //    even with no linked worktrees present, preserving launchOne.
  const desktopBase = join(
    home,
    ".agent-native-desktop",
    "userdata",
    "launcher-packages",
    "fixture",
  );
  mkdirSync(desktopBase, { recursive: true });
  writeFileSync(join(desktopBase, "installed.json"), "{corrupt-desktop-json");
  const runPruneInChild = () =>
    spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `import { pruneUnusedLaunchCopies } from ${JSON.stringify(new URL("../src/apps.ts", import.meta.url).href)};
         const out = pruneUnusedLaunchCopies(${JSON.stringify(repo)}, {
           keepCommit: ${JSON.stringify(removed.commit)},
           runningProcesses: () => ({ commands: [], cwds: [] }),
         });
         console.log(JSON.stringify(out));`,
      ],
      { env, encoding: "utf8" },
    );
  const corruptDesktopProbe = runPruneInChild();
  assert.equal(
    corruptDesktopProbe.status,
    0,
    corruptDesktopProbe.stderr || corruptDesktopProbe.stdout,
  );
  assert.deepEqual(JSON.parse(corruptDesktopProbe.stdout).pruned, []);
  assert.equal(existsSync(launchOne), true);

  // Clear the corrupt registration BEFORE testing editor-stock access errors in complete isolation.
  rmSync(desktopBase, { recursive: true, force: true });

  // 3b. Unreadable Desktop editor-stock directory must propagate an error via statIfPresent (not silently return empty).
  if (
    process.platform !== "win32" &&
    typeof process.getuid === "function" &&
    process.getuid() !== 0
  ) {
    const stockDir = join(
      home,
      ".agent-native-desktop",
      "userdata",
      "launcher-packages",
      "editor-stock",
      "fixture",
    );
    mkdirSync(stockDir, { recursive: true });
    writeFileSync(join(stockDir, "active.json"), "{}");
    chmodSync(stockDir, 0o000);
    t.after(() => {
      try {
        chmodSync(stockDir, 0o700);
      } catch {}
    });
    const stockWarningsProbe = spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `import { desktopApps } from ${JSON.stringify(new URL("../src/desktop.ts", import.meta.url).href)};
         const warnings = [];
         desktopApps(warnings);
         console.log(JSON.stringify({ warnings }));`,
      ],
      { env, encoding: "utf8" },
    );
    assert.equal(
      stockWarningsProbe.status,
      0,
      stockWarningsProbe.stderr || stockWarningsProbe.stdout,
    );
    assert.ok(
      JSON.parse(stockWarningsProbe.stdout).warnings.length > 0,
      "Expected desktopApps() to report an access warning for chmod 000 editor-stock dir",
    );
    const blockedStockProbe = runPruneInChild();
    assert.equal(
      blockedStockProbe.status,
      0,
      blockedStockProbe.stderr || blockedStockProbe.stdout,
    );
    assert.deepEqual(JSON.parse(blockedStockProbe.stdout).pruned, []);
    assert.equal(existsSync(launchOne), true);
    chmodSync(stockDir, 0o700);
    rmSync(join(stockDir, ".."), { recursive: true, force: true });
  }

  // 4. Valid Desktop registration (0 warnings) pointing at one.commit protects launchOne
  //    while an unrelated eligible launch copy (launchControl for two.commit) is pruned in the same run.
  git(repo, "worktree", "add", "--detach", desktopBase, one.commit);
  writeFileSync(
    join(desktopBase, "installed.json"),
    JSON.stringify({
      version: "1.0.0",
      sha256: "a".repeat(64),
      checkedAt: 1700000000000,
    }),
  );

  const desktopProbe = spawnSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `import { desktopApps } from ${JSON.stringify(new URL("../src/desktop.ts", import.meta.url).href)};
       const warnings = [];
       const apps = desktopApps(warnings);
       console.log(JSON.stringify({ warnings, count: apps.length }));`,
    ],
    { env, encoding: "utf8" },
  );
  assert.equal(
    desktopProbe.status,
    0,
    desktopProbe.stderr || desktopProbe.stdout,
  );
  assert.deepEqual(JSON.parse(desktopProbe.stdout), { warnings: [], count: 1 });

  const launchControl = createLauncherCopy(two.commit);
  const pruneProbe = runPruneInChild();
  assert.equal(pruneProbe.status, 0, pruneProbe.stderr || pruneProbe.stdout);
  assert.deepEqual(JSON.parse(pruneProbe.stdout).pruned, [two.commit]);
  assert.equal(existsSync(launchControl), false);
  assert.equal(existsSync(launchOne), true);

  // Cleanup Desktop worktree and verify prune now removes launchOne.
  git(repo, "worktree", "remove", "--force", desktopBase);
  const prunedNow = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => ({ commands: [], cwds: [] }),
  });
  assert.deepEqual(prunedNow.pruned, [one.commit]);
  assert.equal(existsSync(launchOne), false);
});

test("pruneUnusedLaunchCopies preserves locked, stale-receipt, ignored-file, nested-repo, dirty, mismatched, symlinked, and unrelated stale worktrees", (t) => {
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
  if (process.platform !== "win32") {
    symlinkSync(outsideTarget, join(launchRoot, "a".repeat(40)));
  }

  // 2. Plain directory under launch/ without worktree or ownership receipt.
  const foreignDir = join(launchRoot, "b".repeat(40));
  mkdirSync(foreignDir, { recursive: true });
  writeFileSync(join(foreignDir, "user-file.txt"), "keep\n");

  // 3. Unrelated temporarily unavailable worktree registration must NOT be pruned.
  const stalePath = join(root, "offline-drive-worktree");
  git(repo, "worktree", "add", "--detach", stalePath, base);
  rmSync(stalePath, { recursive: true, force: true });

  // 4. Stale receipt: launcher creates a copy (generation G1), user deletes worktree and
  //    manually recreates a detached worktree at the same path/commit -> admin generation missing -> preserved!
  const originalLaunch = createLauncherCopy(added.commit);
  git(repo, "worktree", "remove", "--force", originalLaunch);
  git(repo, "worktree", "add", "--detach", originalLaunch, added.commit);

  const passStaleReceipt = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => ({ commands: [], cwds: [] }),
  });
  assert.deepEqual(passStaleReceipt.pruned, []);
  assert.equal(existsSync(join(outsideTarget, "important.txt")), true);
  assert.equal(existsSync(join(foreignDir, "user-file.txt")), true);
  assert.equal(existsSync(originalLaunch), true);
  assert.equal(
    git(repo, "worktree", "list", "--porcelain").includes(
      "offline-drive-worktree",
    ),
    true,
  );

  // 5. Locked launcher-owned worktree must be preserved.
  git(repo, "worktree", "remove", "--force", originalLaunch);
  const ownedLaunch = createLauncherCopy(added.commit);
  git(repo, "worktree", "lock", ownedLaunch);

  const passLocked = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => ({ commands: [], cwds: [] }),
  });
  assert.deepEqual(passLocked.pruned, []);
  assert.equal(existsSync(ownedLaunch), true);
  git(repo, "worktree", "unlock", ownedLaunch);

  // 6. Ignored user file (.env), nested git repo under ignored target/, unexpected untracked file,
  //    unexpected tracked edit, and arbitrary (non-branding) product.json edit must ALL be preserved.
  const ignoredEnv = join(ownedLaunch, ".env");
  writeFileSync(ignoredEnv, "SECRET=keep\n");
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(ignoredEnv), true);
  rmSync(ignoredEnv);

  const nestedRepo = join(ownedLaunch, "target", "deep", "nested-repo");
  mkdirSync(nestedRepo, { recursive: true });
  git(nestedRepo, "init", "-b", "main");
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(nestedRepo), true);
  rmSync(join(ownedLaunch, "target", "deep"), { recursive: true, force: true });

  const userNote = join(ownedLaunch, "notes.txt");
  writeFileSync(userNote, "do not delete\n");
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(userNote), true);
  rmSync(userNote);

  writeFileSync(
    join(ownedLaunch, "product.json"),
    JSON.stringify({ ...brandedProductJson, customUserKey: true }, null, 2) +
      "\n",
  );
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  git(ownedLaunch, "checkout", "--", "product.json");

  writeFileSync(join(ownedLaunch, "other.txt"), "user edit\n");
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  git(ownedLaunch, "checkout", "--", "other.txt");

  // 7. Unlocked launcher-owned worktree whose HEAD no longer matches directory name -> preserved.
  //    Even after checking out added.commit again, the modified reflog / ORIG_HEAD keeps it preserved.
  git(ownedLaunch, "checkout", "--detach", base);
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(ownedLaunch), true);

  git(ownedLaunch, "checkout", "--detach", added.commit);
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(ownedLaunch), true);

  // Recreate an unmodified launcher-owned copy -> prunes cleanly while keeping unrelated stale worktree intact.
  git(repo, "worktree", "remove", "--force", ownedLaunch);
  const freshOwnedLaunch = createLauncherCopy(added.commit);
  const passClean = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => ({ commands: [], cwds: [] }),
  });
  assert.deepEqual(passClean.pruned, [added.commit]);
  assert.equal(existsSync(freshOwnedLaunch), false);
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
  let launchDir = createLauncherCopy(added.commit);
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

test("pruneUnusedLaunchCopies preserves target/notes.txt, build/.env, assume-unchanged edits, receipt replacement, and mid-quarantine references", (t) => {
  const { root, repo, makeMod, call, createLauncherCopy } = setupFixture(t);
  const modDir = makeMod("first");
  const added = call(["add", modDir, "--repo", repo]);
  const removed = call(["remove", "first", "--repo", repo]);
  const { common } = rootOf(repo);
  let launchDir = createLauncherCopy(added.commit);
  const receiptPath = join(
    common,
    "agent-native",
    "launch-owners",
    added.commit + ".json",
  );

  // 1. User file target/notes.txt inside a Cargo target/ directory must be preserved.
  const targetNote = join(launchDir, "target", "notes.txt");
  writeFileSync(targetNote, "keep my notes\n");
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(targetNote), true);
  rmSync(targetNote);

  // 2. Ignored/untracked build/.env must be preserved.
  const buildEnv = join(launchDir, "build", ".env");
  mkdirSync(join(launchDir, "build"), { recursive: true });
  writeFileSync(buildEnv, "SECRET=1\n");
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(buildEnv), true);
  rmSync(join(launchDir, "build"), { recursive: true, force: true });

  // 3. Tracked file hidden from git status via assume-unchanged must be preserved.
  git(launchDir, "update-index", "--assume-unchanged", "other.txt");
  writeFileSync(join(launchDir, "other.txt"), "hidden user edit\n");
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(launchDir), true);
  git(launchDir, "update-index", "--no-assume-unchanged", "other.txt");
  git(launchDir, "checkout", "--", "other.txt");

  // 3b. Tracked file hidden from git status via skip-worktree must also be preserved.
  git(launchDir, "update-index", "--skip-worktree", "other.txt");
  writeFileSync(join(launchDir, "other.txt"), "skip-worktree edit\n");
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(launchDir), true);
  git(launchDir, "update-index", "--no-skip-worktree", "other.txt");
  git(launchDir, "checkout", "--", "other.txt");
  // Recreate a clean launcher copy before sub-test 4 since update-index/checkout intentionally replaced inodes.
  git(repo, "worktree", "remove", "--force", launchDir);
  launchDir = createLauncherCopy(added.commit);

  // 4. Receipt removed during quarantine (before final deletion) must restore and preserve the worktree.
  const savedReceipt = readFileSync(receiptPath, "utf8");
  let receiptCalls = 0;
  const receiptRemoved = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => {
      receiptCalls += 1;
      if (receiptCalls === 2) rmSync(receiptPath);
      return { commands: [], cwds: [] };
    },
  });
  assert.deepEqual(receiptRemoved.pruned, []);
  assert.equal(existsSync(launchDir), true);
  writeFileSync(receiptPath, savedReceipt);

  // 5. New mod ref created during quarantine must restore and preserve the worktree.
  const midRef = "refs/heads/agent-native/mods/fedcba9876543210";
  let refCalls = 0;
  const refAddedMidRun = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => {
      refCalls += 1;
      if (refCalls === 2) git(repo, "update-ref", midRef, added.commit);
      return { commands: [], cwds: [] };
    },
  });
  assert.deepEqual(refAddedMidRun.pruned, []);
  assert.equal(existsSync(launchDir), true);
  git(repo, "update-ref", "-d", midRef);

  // 6. Unknown user files inside ANY artifact subtree — even alongside valid generator markers —
  //    and post-build edits to recorded generated files must ALL preserve the worktree.
  const strayCaseGroups = [
    {
      setup: () => {
        writeFileSync(
          join(launchDir, "target", "release", "notes.txt"),
          "keep\n",
        );
      },
      check: join(launchDir, "target", "release", "notes.txt"),
      cleanup: () => rmSync(join(launchDir, "target", "release", "notes.txt")),
    },
    {
      setup: () => {
        const d = join(
          launchDir,
          "target",
          "release",
          "build",
          "foo-0123456789abcdef",
        );
        mkdirSync(d, { recursive: true });
        writeFileSync(join(d, "notes.txt"), "keep\n");
      },
      check: join(
        launchDir,
        "target",
        "release",
        "build",
        "foo-0123456789abcdef",
        "notes.txt",
      ),
      cleanup: () =>
        rmSync(join(launchDir, "target", "release", "build"), {
          recursive: true,
          force: true,
        }),
    },
    {
      setup: () => {
        mkdirSync(join(launchDir, "node_modules", ".cache"), {
          recursive: true,
        });
        writeFileSync(
          join(launchDir, "node_modules", ".package-lock.json"),
          "{}",
        );
        writeFileSync(join(launchDir, "node_modules", "notes.txt"), "keep\n");
      },
      check: join(launchDir, "node_modules", "notes.txt"),
      cleanup: () =>
        rmSync(join(launchDir, "node_modules"), {
          recursive: true,
          force: true,
        }),
    },
    {
      setup: () => {
        mkdirSync(join(launchDir, "node_modules", ".cache"), {
          recursive: true,
        });
        writeFileSync(
          join(launchDir, "node_modules", ".package-lock.json"),
          "{}",
        );
        writeFileSync(
          join(launchDir, "node_modules", ".cache", "notes.txt"),
          "keep\n",
        );
      },
      check: join(launchDir, "node_modules", ".cache", "notes.txt"),
      cleanup: () =>
        rmSync(join(launchDir, "node_modules"), {
          recursive: true,
          force: true,
        }),
    },
    {
      setup: () => {
        mkdirSync(join(launchDir, "node_modules", "example"), {
          recursive: true,
        });
        writeFileSync(
          join(launchDir, "node_modules", ".package-lock.json"),
          "{}",
        );
        writeFileSync(
          join(launchDir, "node_modules", "example", "package.json"),
          "{}",
        );
        writeFileSync(
          join(launchDir, "node_modules", "example", "notes.txt"),
          "keep\n",
        );
      },
      check: join(launchDir, "node_modules", "example", "notes.txt"),
      cleanup: () =>
        rmSync(join(launchDir, "node_modules"), {
          recursive: true,
          force: true,
        }),
    },
    {
      setup: () => {
        mkdirSync(join(launchDir, ".build", "electron", "resources"), {
          recursive: true,
        });
        writeFileSync(
          join(launchDir, ".build", "electron", "version"),
          "1.0.0",
        );
        writeFileSync(
          join(launchDir, ".build", "electron", "resources", "notes.txt"),
          "keep\n",
        );
      },
      check: join(launchDir, ".build", "electron", "resources", "notes.txt"),
      cleanup: () =>
        rmSync(join(launchDir, ".build"), { recursive: true, force: true }),
    },
    {
      setup: () => {
        mkdirSync(join(launchDir, "out"), { recursive: true });
        mkdirSync(join(launchDir, "out-build"), { recursive: true });
        writeFileSync(
          join(launchDir, "out", "main.js"),
          "console.log('ok');\n",
        );
        writeFileSync(join(launchDir, "out-build", "notes.txt"), "keep\n");
      },
      check: join(launchDir, "out-build", "notes.txt"),
      cleanup: () => {
        rmSync(join(launchDir, "out"), { recursive: true, force: true });
        rmSync(join(launchDir, "out-build"), { recursive: true, force: true });
      },
    },
    {
      setup: () => {
        mkdirSync(join(launchDir, "zig-out", "bin"), { recursive: true });
        mkdirSync(join(launchDir, "zig-out", "share"), { recursive: true });
        writeFileSync(
          join(launchDir, "zig-out", "share", "notes.txt"),
          "keep\n",
        );
      },
      check: join(launchDir, "zig-out", "share", "notes.txt"),
      cleanup: () =>
        rmSync(join(launchDir, "zig-out"), { recursive: true, force: true }),
    },
    {
      setup: () => {
        writeFileSync(join(launchDir, "target", ".envrc"), "export SECRET=1\n");
      },
      check: join(launchDir, "target", ".envrc"),
      cleanup: () => rmSync(join(launchDir, "target", ".envrc")),
    },
    {
      setup: () => {
        writeFileSync(
          join(launchDir, "target", ".env-prod"),
          "PROD_KEY=keep\n",
        );
      },
      check: join(launchDir, "target", ".env-prod"),
      cleanup: () => rmSync(join(launchDir, "target", ".env-prod")),
    },
  ];
  for (const sc of strayCaseGroups) {
    sc.setup();
    assert.deepEqual(
      pruneUnusedLaunchCopies(repo, {
        keepCommit: removed.commit,
        runningProcesses: () => ({ commands: [], cwds: [] }),
      }).pruned,
      [],
      "Expected worktree preservation for " + sc.check,
    );
    assert.equal(existsSync(sc.check), true);
    sc.cleanup();
  }

  // 6a-bom. A leading UTF-8 BOM filename alongside a recorded filename (e.g. "\uFEFFapp-bin"
  //         next to "app-bin") must NOT collide via BOM stripping and must preserve the worktree.
  const bomPeer = join(
    launchDir,
    "target",
    "release",
    "\uFEFF" + (process.platform === "win32" ? "app-bin.exe" : "app-bin"),
  );
  writeFileSync(bomPeer, "user file with leading UTF-8 BOM\n");
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(bomPeer), true);
  rmSync(bomPeer);

  // 6a. On Linux, non-UTF-8 raw filename bytes (which could collide with U+FFFD under lossy decoding)
  //     must fail closed and preserve the worktree.
  if (process.platform === "linux") {
    const rawBadName = Buffer.concat([
      Buffer.from(join(launchDir, "target", "release") + "/"),
      Buffer.from([0x66, 0x80, 0x2e, 0x74, 0x78, 0x74]),
    ]);
    writeFileSync(rawBadName, "non-utf8 user file\n");
    assert.deepEqual(
      pruneUnusedLaunchCopies(repo, {
        keepCommit: removed.commit,
        runningProcesses: () => ({ commands: [], cwds: [] }),
      }).pruned,
      [],
    );
    assert.equal(existsSync(rawBadName), true);
    rmSync(rawBadName);
  }

  // 6b. Modifying an already-recorded generated artifact with the EXACT same byte length AND
  //     exact nanosecond timestamp equality (whole-second timestamp set before recording) proves
  //     SHA-256 catches the modification even when (dev, ino, size, mtimeNs) are identical.
  git(repo, "worktree", "remove", "--force", launchDir);
  const exactTime = new Date("2026-01-01T00:00:00.000Z");
  const preparedExact = prepareLaunchWorktree(repo, added.commit);
  const relArt =
    process.platform === "win32"
      ? "target/release/app-bin.exe"
      : "target/release/app-bin";
  const recordedArtifact = join(preparedExact.cwd, relArt);
  mkdirSync(join(recordedArtifact, ".."), { recursive: true });
  writeFileSync(recordedArtifact, "compiled-binary-payload\n");
  if (process.platform !== "win32") chmodSync(recordedArtifact, 0o755);
  utimesSync(recordedArtifact, exactTime, exactTime);
  writeFileSync(
    join(preparedExact.cwd, "target", "CACHEDIR.TAG"),
    "Signature: 8a477f597d28d172789f06886806bc55\n",
  );
  preparedExact.recordArtifacts({
    kind: "cargo",
    reportedFiles: [recordedArtifact],
    buildScriptOutDirs: [],
  });
  preparedExact.release();

  const beforeStat = lstatSync(recordedArtifact, { bigint: true });
  const origBytes = readFileSync(recordedArtifact);
  const sameSizeModified = Buffer.from(origBytes);
  sameSizeModified[0] = sameSizeModified[0] === 0x58 ? 0x59 : 0x58;
  assert.equal(sameSizeModified.length, origBytes.length);
  writeFileSync(recordedArtifact, sameSizeModified);
  utimesSync(recordedArtifact, exactTime, exactTime);
  const afterStat = lstatSync(recordedArtifact, { bigint: true });
  assert.equal(afterStat.dev, beforeStat.dev);
  assert.equal(afterStat.ino, beforeStat.ino);
  assert.equal(afterStat.size, beforeStat.size);
  assert.equal(afterStat.mtimeNs, beforeStat.mtimeNs);
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(recordedArtifact), true);

  // 6c. Isolated repeat-launch fixture: recreate a clean launcher copy, then open a repeat launch
  //     and add a user file before recordArtifacts(). Must preserve while user file exists, and
  //     prune cleanly once only that user file is removed (proving no leftover mismatch masked it).
  git(repo, "worktree", "remove", "--force", launchDir);
  const isolatedRepeatDir = createLauncherCopy(added.commit);
  assert.equal(isolatedRepeatDir, launchDir);
  const repeatPrepared = prepareLaunchWorktree(repo, added.commit);
  const userDuringRepeat = join(
    launchDir,
    "target",
    "release",
    "user-note.txt",
  );
  writeFileSync(userDuringRepeat, "added during repeat launch\n");
  repeatPrepared.recordArtifacts();
  repeatPrepared.release();
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(userDuringRepeat), true);
  rmSync(userDuringRepeat);
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [added.commit],
  );
  assert.equal(existsSync(launchDir), false);

  // 6c-env: Initial build containing .envrc must refuse to record an artifact manifest and preserve.
  const preparedEnvrc = prepareLaunchWorktree(repo, added.commit);
  mkdirSync(join(preparedEnvrc.cwd, "target"), { recursive: true });
  writeFileSync(join(preparedEnvrc.cwd, "target", ".envrc"), "export A=1\n");
  preparedEnvrc.recordArtifacts();
  preparedEnvrc.release();
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(join(preparedEnvrc.cwd, "target", ".envrc")), true);

  // Recreate a clean launcher copy for subsequent checks (new generation gets its own manifest).
  git(repo, "worktree", "remove", "--force", launchDir);
  const cleanLaunchDir = createLauncherCopy(added.commit);
  assert.equal(cleanLaunchDir, launchDir);

  // 6d. A replacement directory at launchDir copying the original .git pointer and tracked files
  //     (new inode) must be rejected by the persisted creation-time dirDev/dirIno identity.
  const displacedDir = join(root, "displaced-original-launch");
  renameSync(launchDir, displacedDir);
  mkdirSync(launchDir, { mode: 0o700 });
  for (const name of [
    ".git",
    ".gitignore",
    "item.txt",
    "other.txt",
    "product.json",
  ]) {
    cpSync(join(displacedDir, name), join(launchDir, name));
  }
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(launchDir), true);
  rmSync(launchDir, { recursive: true, force: true });
  renameSync(displacedDir, launchDir);

  // 7. An exception thrown during post-quarantine revalidation must restore the worktree rather than strand it.
  let throwCalls = 0;
  const secondCheckThrows = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => {
      throwCalls += 1;
      if (throwCalls === 2)
        throw new Error("simulated post-quarantine failure");
      return { commands: [], cwds: [] };
    },
  });
  assert.deepEqual(secondCheckThrows.pruned, []);
  assert.equal(existsSync(launchDir), true);

  // Once clean with intact receipt and no live references, prunes cleanly.
  const clean = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => ({ commands: [], cwds: [] }),
  });
  assert.deepEqual(clean.pruned, [added.commit]);
  assert.equal(existsSync(launchDir), false);

  // 8. A foreign worktree registered at the vacant original launchDir during quarantine
  //    must prevent deletion AND must NOT receive a nested `<launchTwo>/<commit>` on restore.
  const secondMod = makeMod("second", "other.txt", "second\n");
  const addedTwo = call(["add", secondMod, "--repo", repo]);
  const removedTwo = call(["remove", "second", "--repo", repo]);
  const launchTwo = createLauncherCopy(addedTwo.commit);
  let vacantCalls = 0;
  const foreignAtOriginal = pruneUnusedLaunchCopies(repo, {
    keepCommit: removedTwo.commit,
    runningProcesses: () => {
      vacantCalls += 1;
      if (vacantCalls === 2) {
        git(repo, "worktree", "add", "--detach", launchTwo, addedTwo.commit);
      }
      return { commands: [], cwds: [] };
    },
  });
  assert.deepEqual(foreignAtOriginal.pruned, []);
  assert.equal(existsSync(launchTwo), true);
  assert.equal(existsSync(join(launchTwo, addedTwo.commit)), false);
  git(repo, "worktree", "remove", "--force", launchTwo);

  // 9. A symlink placed at the vacant original launchDir during quarantine must NEVER cause
  //    restore() to move the quarantined worktree through the symlink into an external folder.
  if (process.platform !== "win32") {
    const thirdMod = makeMod("third", "item.txt", "third\n");
    const addedThree = call(["add", thirdMod, "--repo", repo]);
    const removedThree = call(["remove", "third", "--repo", repo]);
    const launchThree = createLauncherCopy(addedThree.commit);
    const outsideRestoreTarget = join(root, "outside-restore-keep");
    mkdirSync(outsideRestoreTarget, { recursive: true });
    let symlinkCalls = 0;
    const symlinkAtOriginal = pruneUnusedLaunchCopies(repo, {
      keepCommit: removedThree.commit,
      runningProcesses: () => {
        symlinkCalls += 1;
        if (symlinkCalls === 2) {
          symlinkSync(outsideRestoreTarget, launchThree);
          return undefined;
        }
        return { commands: [], cwds: [] };
      },
    });
    assert.deepEqual(symlinkAtOriginal.pruned, []);
    assert.equal(
      existsSync(join(outsideRestoreTarget, addedThree.commit)),
      false,
    );
    rmSync(launchThree, { force: true });
    rmSync(outsideRestoreTarget, { recursive: true, force: true });
  }
});

test("process resource coverage fails closed on lsof error annotations, missing cwd/txt/exe, and same-user Linux EACCES", () => {
  // macOS lsof: complete resolved paths for self (100) and live peer (200), plus exited peer (300).
  const okLsof = [
    "p100",
    "fcwd",
    "n/tmp/work",
    "ftxt",
    "n/usr/bin/node",
    "p200",
    "fcwd",
    "n/tmp/peer",
    "ftxt",
    "n/usr/bin/app",
    "",
  ].join("\n");
  assert.deepEqual(
    reconcileMacLsofOutput(okLsof, 100, [200, 300], (pid) =>
      pid === 300 ? "exited" : "alive",
    ),
    ["/tmp/peer", "/usr/bin/app"],
  );

  // macOS lsof: error annotation in cwd or txt name field must fail closed.
  const errCwdLsof = [
    "p100",
    "fcwd",
    "n/tmp/work",
    "ftxt",
    "n/usr/bin/node",
    "p200",
    "fcwd",
    "n(unknown)",
    "ftxt",
    "n/usr/bin/app",
    "",
  ].join("\n");
  assert.equal(
    reconcileMacLsofOutput(errCwdLsof, 100, [200], () => "alive"),
    undefined,
  );

  const errTxtLsof = [
    "p100",
    "fcwd",
    "n/tmp/work",
    "ftxt",
    "n/usr/bin/node",
    "p200",
    "fcwd",
    "n/tmp/peer",
    "ftxt",
    "n/usr/bin/app (readlink: Permission denied)",
    "",
  ].join("\n");
  assert.equal(
    reconcileMacLsofOutput(errTxtLsof, 100, [200], () => "alive"),
    undefined,
  );

  // macOS lsof: an ftxt record with no n-line must fail closed even when a later ftxt has a valid path.
  const emptyFtxtLsof = [
    "p100",
    "fcwd",
    "n/tmp/work",
    "ftxt",
    "n/usr/bin/node",
    "p200",
    "fcwd",
    "n/tmp/peer",
    "ftxt",
    "ftxt",
    "n/usr/lib/libSystem.dylib",
    "",
  ].join("\n");
  assert.equal(
    reconcileMacLsofOutput(emptyFtxtLsof, 100, [200], () => "alive"),
    undefined,
  );

  // macOS lsof: surviving same-user PID with only cwd (missing txt) must fail closed.
  const onlyCwdLsof = [
    "p100",
    "fcwd",
    "n/tmp/work",
    "ftxt",
    "n/usr/bin/node",
    "p200",
    "fcwd",
    "n/tmp/peer",
    "",
  ].join("\n");
  assert.equal(
    reconcileMacLsofOutput(onlyCwdLsof, 100, [200], () => "alive"),
    undefined,
  );

  // Linux /proc: complete resolved cwd + exe passes; other-user EACCES is ignored; exited PID is ignored.
  assert.deepEqual(
    reconcileLinuxProcCoverage(
      100,
      [200, 300],
      [
        {
          pid: 1,
          sameUser: false,
          cwd: { ok: false, code: "EACCES" },
          exe: { ok: false, code: "EACCES" },
        },
        {
          pid: 200,
          sameUser: true,
          cwd: { ok: true, path: "/tmp/peer" },
          exe: { ok: true, path: "/usr/bin/app" },
        },
      ],
      (pid) => (pid === 300 ? "exited" : "alive"),
    ),
    ["/tmp/peer", "/usr/bin/app"],
  );

  // Linux /proc: same-user EACCES (no command-string exemptions) must fail closed.
  assert.equal(
    reconcileLinuxProcCoverage(
      100,
      [200],
      [
        {
          pid: 200,
          sameUser: true,
          cwd: { ok: false, code: "EACCES" },
          exe: { ok: false, code: "EACCES" },
        },
      ],
      () => "alive",
    ),
    undefined,
  );

  // ps parsing: command string "<defunct>" with non-zombie state ("S") must NOT be exempted.
  const parsedPs = parsePsSnapshot(
    [
      "  100 1000 S node cli.ts",
      "  200 1000 S <defunct>",
      "  201 1000 Z real-zombie",
      "",
    ].join("\n"),
    100,
    1000,
  );
  assert.ok(parsedPs);
  assert.deepEqual(parsedPs.sameUserLivePids, [200]);
  assert.equal(parsedPs.sameUserZombiePids.has(201), true);
  assert.equal(parsedPs.sameUserZombiePids.has(200), false);

  // Commands can span lines. Later lines stay searchable, and none can stand in for a real row.
  const psRows = (...rows) =>
    parsePsSnapshot(
      ["  100 1000 S node cli.ts", ...rows, ""].join("\n"),
      100,
      1000,
    );
  const multiLine = psRows("  200 1000 S sh -c cd /srv", "/launch/app --run");
  assert.deepEqual(multiLine?.sameUserLivePids, [200]);
  assert.equal(multiLine.commands.includes("/launch/app --run"), true);
  for (const rows of [
    ["  200 1000 S sh -c x", "200 1000 Z done"],
    ["  200 1000 S sh -c x", "100 1000 S /launch/app"],
    ["  200 1000 S sh -c x", "999 1000 /launch/app run"],
    ["  200 1000 S sh -c x", "  201 1000 S"],
  ]) {
    assert.equal(psRows(...rows), undefined);
  }

  // Linux /proc: surviving same-user PID appearing in /proc AFTER ps (not in sameUserLivePids)
  // that lacks exe (ENOENT) must also be reconciled and fail closed.
  assert.equal(
    reconcileLinuxProcCoverage(
      100,
      [],
      [
        {
          pid: 250,
          sameUser: true,
          zombie: false,
          cwd: { ok: true, path: "/tmp/peer" },
          exe: { ok: false, code: "ENOENT" },
        },
      ],
      () => "alive",
    ),
    undefined,
  );

  // Linux /proc: surviving same-user PID missing exe (ENOENT) must fail closed.
  assert.equal(
    reconcileLinuxProcCoverage(
      100,
      [200],
      [
        {
          pid: 200,
          sameUser: true,
          cwd: { ok: true, path: "/tmp/peer" },
          exe: { ok: false, code: "ENOENT" },
        },
      ],
      () => "alive",
    ),
    undefined,
  );
});

test("metadata publication and retirement never unlink occupied temp paths or replaced staged files", (t) => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "an-mods-meta-")));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const ownersDir = join(root, "launch-owners");
  const quarantineRoot = join(root, "launch-quarantine");
  const slotName = "slot-1";
  const slotDir = join(quarantineRoot, slotName);
  mkdirSync(ownersDir, { mode: 0o700 });
  mkdirSync(quarantineRoot, { mode: 0o700 });
  mkdirSync(slotDir, { mode: 0o700 });

  const ownersStat = lstatSync(ownersDir, { bigint: true });
  const ownersIdentity = {
    dev: String(ownersStat.dev),
    ino: String(ownersStat.ino),
  };
  const slotStat = lstatSync(slotDir, { bigint: true });
  const slotIdentity = {
    dev: String(slotStat.dev),
    ino: String(slotStat.ino),
  };

  // 1. Occupied temporary destination during manifest publication must be preserved intact.
  const occupiedTmp = join(ownersDir, "occupied.tmp");
  writeFileSync(occupiedTmp, "keep-occupied-tmp\n");
  assert.equal(
    publishExclusiveFile(
      root,
      "launch-owners",
      ownersDir,
      ownersIdentity,
      "occupied.tmp",
      "manifest.json",
      '{"ok":true}',
    ),
    false,
  );
  assert.equal(readFileSync(occupiedTmp, "utf8"), "keep-occupied-tmp\n");
  assert.equal(existsSync(join(ownersDir, "manifest.json")), false);

  // 2. Occupied staging path during metadata retirement must be preserved intact.
  const srcPath = join(ownersDir, "receipt.json");
  writeFileSync(srcPath, JSON.stringify({ kind: "launch-worktree", ok: true }));
  const occupiedStaged = join(slotDir, "occupied-staged.json");
  writeFileSync(occupiedStaged, "keep-occupied-staged\n");
  assert.equal(
    retireOwnedJsonFile(
      ownersDir,
      "receipt.json",
      quarantineRoot,
      slotName,
      slotDir,
      slotIdentity,
      "receipt",
      (p) => p.ok === true,
      { stagedName: "occupied-staged.json" },
    ),
    false,
  );
  assert.equal(readFileSync(occupiedStaged, "utf8"), "keep-occupied-staged\n");
  assert.equal(existsSync(srcPath), true);

  // 3. A staged file replaced after hardlinking must NOT be unlinked in finally, and src must survive.
  const replacedStaged = join(slotDir, "replaced-staged.json");
  assert.equal(
    retireOwnedJsonFile(
      ownersDir,
      "receipt.json",
      quarantineRoot,
      slotName,
      slotDir,
      slotIdentity,
      "receipt",
      (p) => p.ok === true,
      {
        stagedName: "replaced-staged.json",
        afterStage: (staged) => {
          rmSync(staged);
          writeFileSync(staged, "replacement-must-survive\n");
        },
      },
    ),
    false,
  );
  assert.equal(
    readFileSync(replacedStaged, "utf8"),
    "replacement-must-survive\n",
  );
  assert.equal(existsSync(srcPath), true);
});

test("initial-build stray user notes are never adopted into the artifact manifest", (t) => {
  const { repo, makeMod, call } = setupFixture(t);
  const modDir = makeMod("first");
  const added = call(["add", modDir, "--repo", repo]);
  const removed = call(["remove", "first", "--repo", repo]);
  const { common } = rootOf(repo);
  const binRel =
    process.platform === "win32"
      ? "target/release/app-bin.exe"
      : "target/release/app-bin";

  for (const strayRel of [
    "target/release/notes.txt",
    "target/notes.txt",
    "target/release/deps/notes.txt",
    "target/release/deps/notes-0123456789abcdef.d",
    "target/release/incremental/personal/notes.bin",
    "target/release/.fingerprint/notes-0123456789abcdef/lib-notes.txt",
    "target/release/build/notes-0123456789abcdef/output",
    binRel + ".dSYM/Contents/Resources/DWARF/notes.txt",
    "target/personal/.fingerprint/app-bin-0123456789abcdef/lib-notes.json",
    "target/release/.fingerprint/app-bin-0123456789abcdef/lib-notes.json",
    "target/personal/incremental/app-bin-0123456789abcdef/s-1-a.lock",
  ]) {
    const prepared = prepareLaunchWorktree(repo, added.commit);
    const appBin = join(prepared.cwd, binRel);
    mkdirSync(join(appBin, ".."), { recursive: true });
    writeFileSync(appBin, "compiled-binary-payload\n");
    const strayPath = join(prepared.cwd, strayRel);
    mkdirSync(join(strayPath, ".."), { recursive: true });
    writeFileSync(strayPath, "user note written during initial build\n");
    prepared.recordArtifacts({
      kind: "cargo",
      reportedFiles: [appBin],
      buildScriptOutDirs: [],
    });
    prepared.release();

    const receipt = JSON.parse(
      readFileSync(
        join(common, "agent-native", "launch-owners", added.commit + ".json"),
        "utf8",
      ),
    );
    const manifestPath = join(
      common,
      "agent-native",
      "launch-owners",
      added.commit + "-" + receipt.generation + ".artifacts.json",
    );
    assert.equal(existsSync(manifestPath), false);
    assert.deepEqual(
      pruneUnusedLaunchCopies(repo, {
        keepCommit: removed.commit,
        runningProcesses: () => ({ commands: [], cwds: [] }),
      }).pruned,
      [],
      "Expected initial-build stray file to prevent pruning: " + strayRel,
    );
    assert.equal(existsSync(strayPath), true);
    git(repo, "worktree", "remove", "--force", prepared.cwd);
  }

  // Without verified build provenance (default kind: "none"), untracked target files are never adopted.
  const preparedNoProv = prepareLaunchWorktree(repo, added.commit);
  const untracked = join(preparedNoProv.cwd, binRel);
  mkdirSync(join(untracked, ".."), { recursive: true });
  writeFileSync(untracked, "unproven-payload\n");
  preparedNoProv.recordArtifacts();
  preparedNoProv.release();
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(untracked), true);
});

test("git-clean tracked files modified under gitattributes ident normalization are preserved", (t) => {
  const { repo, makeMod, call, createLauncherCopy } = setupFixture(t, {
    ".gitattributes": "ident-file.txt ident\n",
    "ident-file.txt": "$Id$\n",
  });

  const modDir = makeMod("identmod");
  const added = call(["add", modDir, "--repo", repo]);
  const removed = call(["remove", "identmod", "--repo", repo]);
  let launchDir = createLauncherCopy(added.commit);

  // Overwrite with an alternate $Id: <40-hex> $ value that Git's ident clean filter normalizes
  // back to $Id$ so `git status --porcelain` reports completely clean despite changed raw bytes.
  const identPath = join(launchDir, "ident-file.txt");
  const alteredIdent = "$Id: " + "a".repeat(40) + " $\n";
  writeFileSync(identPath, alteredIdent);
  assert.equal(git(launchDir, "status", "--porcelain"), "");

  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(readFileSync(identPath, "utf8"), alteredIdent);
});

test("active-launch release preserves a replacement file installed at the marker path", (t) => {
  const { repo, makeMod, call } = setupFixture(t);
  const modDir = makeMod("first");
  const added = call(["add", modDir, "--repo", repo]);
  const { common } = rootOf(repo);
  const activeDir = join(common, "agent-native", "launch-active");
  const before = new Set(existsSync(activeDir) ? readdirSync(activeDir) : []);

  const prepared = prepareLaunchWorktree(repo, added.commit);
  const createdNames = readdirSync(activeDir).filter(
    (name) => !before.has(name),
  );
  assert.equal(createdNames.length, 1);
  const markerPath = join(activeDir, createdNames[0]);

  // Replace the marker with a different inode before release().
  rmSync(markerPath);
  writeFileSync(markerPath, "replacement-active-marker\n");
  prepared.release();

  assert.equal(existsSync(markerPath), true);
  assert.equal(readFileSync(markerPath, "utf8"), "replacement-active-marker\n");
});

test("pruneUnusedLaunchCopies protects unrecognized admin-dir files, mutated restore pointers, and unreadable worktree registrations", (t) => {
  const { root, repo, base, makeMod, call, createLauncherCopy } =
    setupFixture(t);
  const modDir = makeMod("first");
  const added = call(["add", modDir, "--repo", repo]);
  const removed = call(["remove", "first", "--repo", repo]);
  const { common } = rootOf(repo);
  let launchDir = createLauncherCopy(added.commit);
  const receipt = JSON.parse(
    readFileSync(
      join(common, "agent-native", "launch-owners", added.commit + ".json"),
      "utf8",
    ),
  );
  const adminDir = receipt.gitDir;

  // 1. An unrecognized file inside <common>/worktrees/<name> must prevent pruning and survive.
  const adminNote = join(adminDir, "notes.txt");
  writeFileSync(adminNote, "keep admin note\n");
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(launchDir), true);
  assert.equal(existsSync(adminNote), true);
  rmSync(adminNote);

  // 2. Corrupt/unreadable <common>/worktrees/<other>/gitdir (silently omitted by git worktree list)
  //    and invalid/unborn <common>/worktrees/<other>/HEAD must BOTH fail closed.
  const otherWt = join(root, "other-wt");
  git(repo, "worktree", "add", "--detach", otherWt, base);
  const otherAdminDir = join(common, "worktrees", "other-wt");
  const otherGitdirFile = join(otherAdminDir, "gitdir");
  const savedOtherGitdir = readFileSync(otherGitdirFile, "utf8");
  writeFileSync(otherGitdirFile, "");
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(launchDir), true);
  writeFileSync(otherGitdirFile, savedOtherGitdir);

  const otherHeadFile = join(otherAdminDir, "HEAD");
  const savedOtherHead = readFileSync(otherHeadFile, "utf8");
  writeFileSync(otherHeadFile, "ref: refs/heads/unborn-missing-branch\n");
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(launchDir), true);
  writeFileSync(otherHeadFile, savedOtherHead);
  git(repo, "worktree", "remove", "--force", otherWt);

  // 3. Mutating the quarantined worktree's .git pointer before restore() must keep it in quarantine
  //    rather than moving it back with broken Git metadata.
  const quarantineRoot = join(common, "agent-native", "launch-quarantine");
  let mutateCalls = 0;
  let mutatedQuarantinedDir = "";
  const mutatedRestore = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => {
      mutateCalls += 1;
      if (mutateCalls === 2) {
        const slots = readdirSync(quarantineRoot).filter((s) =>
          s.startsWith(added.commit + "-"),
        );
        assert.equal(slots.length, 1);
        mutatedQuarantinedDir = join(quarantineRoot, slots[0], added.commit);
        writeFileSync(
          join(mutatedQuarantinedDir, ".git"),
          "gitdir: /nonexistent/invalid\n",
        );
        return undefined;
      }
      return { commands: [], cwds: [] };
    },
  });
  assert.deepEqual(mutatedRestore.pruned, []);
  assert.equal(existsSync(launchDir), false);
  assert.equal(existsSync(mutatedQuarantinedDir), true);
});

test("pruneUnusedLaunchCopies protects hard-linked metadata, chmod edits, reflog/ORIG_HEAD changes, broken refs, nonexistent detached HEADs, and preexisting quarantine roots", (t) => {
  const { root, repo, base, makeMod, call, createLauncherCopy } =
    setupFixture(t);
  const modDir = makeMod("first");
  const added = call(["add", modDir, "--repo", repo]);
  const removed = call(["remove", "first", "--repo", repo]);
  const { common } = rootOf(repo);
  let launchDir = createLauncherCopy(added.commit);
  const receipt = JSON.parse(
    readFileSync(
      join(common, "agent-native", "launch-owners", added.commit + ".json"),
      "utf8",
    ),
  );
  const adminDir = receipt.gitDir;

  // 1. Preexisting external hard link to <adminDir>/gitdir must prevent quarantine/update
  //    and preserve the external alias byte-for-byte.
  const gitdirPath = join(adminDir, "gitdir");
  const originalGitdirBytes = readFileSync(gitdirPath);
  const externalAlias = join(root, "external-gitdir-alias");
  linkSync(gitdirPath, externalAlias);
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(launchDir), true);
  assert.deepEqual(readFileSync(externalAlias), originalGitdirBytes);
  rmSync(externalAlias);

  // 2. Tracked 100644 file changed to executable (0755) on POSIX must be preserved.
  if (process.platform !== "win32") {
    const trackedPath = join(launchDir, "other.txt");
    chmodSync(trackedPath, 0o755);
    assert.deepEqual(
      pruneUnusedLaunchCopies(repo, {
        keepCommit: removed.commit,
        runningProcesses: () => ({ commands: [], cwds: [] }),
      }).pruned,
      [],
    );
    assert.equal(existsSync(launchDir), true);
    chmodSync(trackedPath, 0o644);
  }

  // 3. Modified logs/HEAD reflog content must be preserved.
  const logsHeadPath = join(adminDir, "logs", "HEAD");
  if (existsSync(logsHeadPath)) {
    const savedLogsHead = readFileSync(logsHeadPath);
    writeFileSync(
      logsHeadPath,
      Buffer.concat([savedLogsHead, Buffer.from("user-note\n")]),
    );
    assert.deepEqual(
      pruneUnusedLaunchCopies(repo, {
        keepCommit: removed.commit,
        runningProcesses: () => ({ commands: [], cwds: [] }),
      }).pruned,
      [],
    );
    assert.equal(existsSync(launchDir), true);
    writeFileSync(logsHeadPath, savedLogsHead);
  }

  // 4. Unexpected ORIG_HEAD (different syntactically valid 40-char OID) must be preserved.
  const origHeadPath = join(adminDir, "ORIG_HEAD");
  if (existsSync(origHeadPath)) {
    const savedOrigHead = readFileSync(origHeadPath);
    writeFileSync(origHeadPath, base + "\n");
    assert.deepEqual(
      pruneUnusedLaunchCopies(repo, {
        keepCommit: removed.commit,
        runningProcesses: () => ({ commands: [], cwds: [] }),
      }).pruned,
      [],
    );
    assert.equal(existsSync(launchDir), true);
    writeFileSync(origHeadPath, savedOrigHead);
  }

  // 5. Malformed ref under refs/heads/agent-native/mods/ (emitting stderr warning while exiting 0)
  //    must fail closed and preserve launch copies.
  const brokenRefDir = join(common, "refs", "heads", "agent-native", "mods");
  mkdirSync(brokenRefDir, { recursive: true });
  const brokenRefPath = join(brokenRefDir, "broken-ref");
  writeFileSync(brokenRefPath, "not-a-valid-oid\n");
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(launchDir), true);
  rmSync(brokenRefPath);

  // 6. Another worktree with a nonexistent but syntactically valid 40-char detached HEAD must fail closed.
  const ghostWt = join(root, "ghost-wt");
  git(repo, "worktree", "add", "--detach", ghostWt, base);
  const ghostHeadFile = join(common, "worktrees", "ghost-wt", "HEAD");
  const savedGhostHead = readFileSync(ghostHeadFile, "utf8");
  writeFileSync(ghostHeadFile, "f".repeat(40) + "\n");
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(launchDir), true);
  writeFileSync(ghostHeadFile, savedGhostHead);
  git(repo, "worktree", "remove", "--force", ghostWt);

  // 7. A preexisting empty launch-quarantine directory must be retained after pruning.
  const quarantineRoot = join(common, "agent-native", "launch-quarantine");
  mkdirSync(quarantineRoot, { mode: 0o700, recursive: true });
  const cleaned = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => ({ commands: [], cwds: [] }),
  });
  assert.deepEqual(cleaned.pruned, [added.commit]);
  assert.equal(existsSync(launchDir), false);
  assert.equal(existsSync(quarantineRoot), true);
});

test("pruneUnusedLaunchCopies preserves unrelated occupied receipts, hard-linked metadata, replaced admin dirs, dropped owner exec bits, and modified deletion-plan targets", (t) => {
  const { root, repo, makeMod, call, createLauncherCopy } = setupFixture(
    t,
    { "run.sh": "#!/bin/sh\necho hi\n" },
    { "run.sh": 0o755 },
  );
  const modDir = makeMod("first");
  const added = call(["add", modDir, "--repo", repo]);
  const removed = call(["remove", "first", "--repo", repo]);
  const { common } = rootOf(repo);

  // 1. An unrelated preexisting file at launch-owners/<commit>.json must NEVER be overwritten
  //    during prepareLaunchWorktree and must prevent pruning.
  const ownersDir = join(common, "agent-native", "launch-owners");
  mkdirSync(ownersDir, { mode: 0o700, recursive: true });
  const receiptPath = join(ownersDir, added.commit + ".json");
  writeFileSync(receiptPath, "unrelated-keep\n");
  const preparedOccupied = prepareLaunchWorktree(repo, added.commit);
  preparedOccupied.release();
  assert.equal(readFileSync(receiptPath, "utf8"), "unrelated-keep\n");
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(preparedOccupied.cwd), true);
  assert.equal(readFileSync(receiptPath, "utf8"), "unrelated-keep\n");
  git(repo, "worktree", "remove", "--force", preparedOccupied.cwd);
  rmSync(receiptPath);

  // Recreate clean launcher copy with legitimate receipt, admin marker, and artifact manifest.
  let launchDir = createLauncherCopy(added.commit);
  const receipt = JSON.parse(readFileSync(receiptPath, "utf8"));
  const manifestPath = join(
    ownersDir,
    added.commit + "-" + receipt.generation + ".artifacts.json",
  );
  assert.equal(existsSync(manifestPath), true);

  // 2. Hard-linked receipt OR hard-linked artifact manifest must fail authorization and preserve both.
  const receiptAlias = join(root, "receipt-alias.json");
  linkSync(receiptPath, receiptAlias);
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(launchDir), true);
  assert.equal(existsSync(receiptAlias), true);
  rmSync(receiptAlias);

  const manifestAlias = join(root, "manifest-alias.json");
  linkSync(manifestPath, manifestAlias);
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(launchDir), true);
  assert.equal(existsSync(manifestAlias), true);
  rmSync(manifestAlias);

  // 3. Replacing <adminDir> with a new directory inode copying all admin files must be rejected.
  const adminDir = receipt.gitDir;
  const movedAdminDir = join(root, "moved-original-admin");
  renameSync(adminDir, movedAdminDir);
  mkdirSync(adminDir, { mode: 0o700 });
  cpSync(movedAdminDir, adminDir, { recursive: true });
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(launchDir), true);
  rmSync(adminDir, { recursive: true, force: true });
  renameSync(movedAdminDir, adminDir);

  // 4. Dropping the owner execute bit on a tracked 100755 file (0o655 still has group/other +x)
  //    must be detected on POSIX and prevent pruning.
  if (process.platform !== "win32") {
    const scriptPath = join(launchDir, "run.sh");
    chmodSync(scriptPath, 0o655);
    assert.deepEqual(
      pruneUnusedLaunchCopies(repo, {
        keepCommit: removed.commit,
        runningProcesses: () => ({ commands: [], cwds: [] }),
      }).pruned,
      [],
    );
    assert.equal(existsSync(launchDir), true);
    chmodSync(scriptPath, 0o755);
  }

  // Once restored, the clean launcher copy prunes cleanly.
  const pruned = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => ({ commands: [], cwds: [] }),
  });
  assert.deepEqual(pruned.pruned, [added.commit]);
  assert.equal(existsSync(launchDir), false);

  // 5. executeVerifiedDeletionPlan must refuse to unlink a file modified in-place after planning
  //    (even at identical byte length) OR newly hard-linked when requireSingleLink is set.
  const planParent = join(root, "plan-dir");
  mkdirSync(planParent, { mode: 0o700 });
  const targetFile = join(planParent, "target.txt");
  writeFileSync(targetFile, "abcd\n");
  const pastTime = new Date("2026-01-01T00:00:00.000Z");
  utimesSync(targetFile, pastTime, pastTime);
  const parentStat = lstatSync(planParent, { bigint: true });
  const fileStat = lstatSync(targetFile, { bigint: true });
  const plan = {
    files: [
      {
        parentParentDir: root,
        parentName: "plan-dir",
        parentDir: planParent,
        parentIdentity: {
          dev: String(parentStat.dev),
          ino: String(parentStat.ino),
        },
        name: "target.txt",
        fileIdentity: {
          dev: fileStat.dev,
          ino: fileStat.ino,
          size: fileStat.size,
          mtimeNs: fileStat.mtimeNs,
          ctimeNs: fileStat.ctimeNs,
          mode: fileStat.mode,
          expectedNlink: 1n,
        },
        isSymlink: false,
      },
    ],
    dirs: [],
  };

  // Add an external hard link while expectedNlink is 1n -> must refuse and preserve both.
  const targetAlias = join(root, "target-alias.txt");
  linkSync(targetFile, targetAlias);
  assert.equal(executeVerifiedDeletionPlan(plan), false);
  assert.equal(readFileSync(targetFile, "utf8"), "abcd\n");
  rmSync(targetAlias);

  // Modify in-place at the exact same length -> mtimeNs/ctimeNs drift must refuse and preserve.
  utimesSync(targetFile, pastTime, pastTime);
  const afterAliasStat = lstatSync(targetFile, { bigint: true });
  plan.files[0].fileIdentity.ctimeNs = afterAliasStat.ctimeNs;
  plan.files[0].fileIdentity.mtimeNs = afterAliasStat.mtimeNs;
  writeFileSync(targetFile, "wxyz\n");
  assert.equal(executeVerifiedDeletionPlan(plan), false);
  assert.equal(readFileSync(targetFile, "utf8"), "wxyz\n");
});

test("pruneUnusedLaunchCopies protects external worktree hard links, partial receipt JSON, tracked-only manifest corruption, and substituted quarantine slots", (t) => {
  const { root, repo, makeMod, call, createLauncherCopy } = setupFixture(t);
  const modDir = makeMod("first");
  const added = call(["add", modDir, "--repo", repo]);
  const removed = call(["remove", "first", "--repo", repo]);
  const { common } = rootOf(repo);
  const ownersDir = join(common, "agent-native", "launch-owners");
  const launchDir = join(common, "agent-native", "launch", added.commit);
  const receiptPath = join(ownersDir, added.commit + ".json");

  // 1. Valid partial receipt-shaped JSON with matching identifying fields plus user data
  //    (missing ownership identities) must NOT be overwritten by prepareLaunchWorktree.
  mkdirSync(ownersDir, { mode: 0o700, recursive: true });
  const partialReceiptJson =
    JSON.stringify(
      {
        schemaVersion: 1,
        kind: "launch-worktree",
        generation: "00000000-0000-4000-8000-000000000001",
        commit: added.commit,
        path: launchDir,
        userNotes: "do-not-overwrite",
      },
      null,
      2,
    ) + "\n";
  writeFileSync(receiptPath, partialReceiptJson);
  const preparedPartial = prepareLaunchWorktree(repo, added.commit);
  preparedPartial.release();
  assert.equal(readFileSync(receiptPath, "utf8"), partialReceiptJson);
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(preparedPartial.cwd), true);
  assert.equal(readFileSync(receiptPath, "utf8"), partialReceiptJson);
  git(repo, "worktree", "remove", "--force", preparedPartial.cwd);
  rmSync(receiptPath);

  // 2. External hard link to a tracked file OR a recorded Cargo artifact must prevent pruning
  //    and leave the external alias link count untouched.
  const copyDir = createLauncherCopy(added.commit);
  const trackedAlias = join(root, "external-tracked-alias.txt");
  linkSync(join(copyDir, "other.txt"), trackedAlias);
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(copyDir), true);
  assert.equal(lstatSync(trackedAlias, { bigint: true }).nlink, 2n);
  rmSync(trackedAlias);

  const binRel =
    process.platform === "win32"
      ? "target/release/app-bin.exe"
      : "target/release/app-bin";
  const artifactAlias = join(root, "external-artifact-alias");
  linkSync(join(copyDir, binRel), artifactAlias);
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(copyDir), true);
  assert.equal(lstatSync(artifactAlias, { bigint: true }).nlink, 2n);
  rmSync(artifactAlias);

  // Clean up copyDir so we can test internal Cargo hard links (both links inside the worktree).
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [added.commit],
  );

  // 2b. Internal Cargo hard link between reported target/release/app-bin and
  //     target/release/deps/app_bin-0123456789abcdef (zero external links) prunes cleanly.
  const preparedInternalLink = prepareLaunchWorktree(repo, added.commit);
  const internalBin = join(preparedInternalLink.cwd, binRel);
  const internalDep = join(
    preparedInternalLink.cwd,
    "target",
    "release",
    "deps",
    process.platform === "win32"
      ? "app_bin-0123456789abcdef.exe"
      : "app_bin-0123456789abcdef",
  );
  mkdirSync(join(internalDep, ".."), { recursive: true });
  writeFileSync(internalDep, "compiled-binary-payload\n");
  linkSync(internalDep, internalBin);
  preparedInternalLink.recordArtifacts({
    kind: "cargo",
    reportedFiles: [internalDep, internalBin],
    buildScriptOutDirs: [],
  });
  preparedInternalLink.release();
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [added.commit],
  );
  assert.equal(existsSync(preparedInternalLink.cwd), false);

  // 3. Tracked-only launcher copy whose generation artifact manifest is hard-linked OR corrupted
  //    must fail authorization and preserve the copy (manifest checked unconditionally).
  const preparedTrackedOnly = prepareLaunchWorktree(repo, added.commit);
  preparedTrackedOnly.recordArtifacts({ kind: "none" });
  preparedTrackedOnly.release();
  const trackedReceipt = JSON.parse(readFileSync(receiptPath, "utf8"));
  const trackedManifestPath = join(
    ownersDir,
    added.commit + "-" + trackedReceipt.generation + ".artifacts.json",
  );
  assert.equal(existsSync(trackedManifestPath), true);

  const trackedManifestAlias = join(root, "tracked-only-manifest-alias.json");
  linkSync(trackedManifestPath, trackedManifestAlias);
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(preparedTrackedOnly.cwd), true);
  rmSync(trackedManifestAlias);

  const savedManifestText = readFileSync(trackedManifestPath, "utf8");
  writeFileSync(trackedManifestPath, "{corrupt-manifest");
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(preparedTrackedOnly.cwd), true);
  writeFileSync(trackedManifestPath, savedManifestText);

  // 4. Substituting the quarantine slot directory with a new inode during post-quarantine
  //    revalidation must fail planning AND preserve the substituted slot intact.
  const quarantineRoot = join(common, "agent-native", "launch-quarantine");
  let slotSwapCalls = 0;
  let substitutedSlot = "";
  const movedOriginalSlot = join(root, "moved-original-slot");
  const slotSwapResult = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => {
      slotSwapCalls += 1;
      if (slotSwapCalls === 2) {
        const slots = readdirSync(quarantineRoot).filter((s) =>
          s.startsWith(added.commit + "-"),
        );
        assert.equal(slots.length, 1);
        substitutedSlot = join(quarantineRoot, slots[0]);
        renameSync(substitutedSlot, movedOriginalSlot);
        mkdirSync(substitutedSlot, { mode: 0o700 });
        renameSync(
          join(movedOriginalSlot, added.commit),
          join(substitutedSlot, added.commit),
        );
      }
      return { commands: [], cwds: [] };
    },
  });
  assert.deepEqual(slotSwapResult.pruned, []);
  assert.equal(substitutedSlot.length > 0, true);
  assert.equal(existsSync(substitutedSlot), true);
  assert.equal(existsSync(join(substitutedSlot, added.commit)), true);
});

test("pruneUnusedLaunchCopies rejects cross-crate fingerprints, corrupt-schema manifests, hard-linked active markers, malformed stale receipts, and preserves existing quarantine permissions", (t) => {
  const { root, repo, makeMod, call, createLauncherCopy } = setupFixture(t);
  const modDir = makeMod("first");
  const added = call(["add", modDir, "--repo", repo]);
  const removed = call(["remove", "first", "--repo", repo]);
  const { common } = rootOf(repo);
  const ownersDir = join(common, "agent-native", "launch-owners");
  const activeDir = join(common, "agent-native", "launch-active");
  const receiptPath = join(ownersDir, added.commit + ".json");
  const binRel =
    process.platform === "win32"
      ? "target/release/app-bin.exe"
      : "target/release/app-bin";

  // 1a. Explicit reportedTargets positive control + cross-package negative fixture:
  //     package "app-bin" owns target "editor" while package "tools" owns target "app-bin".
  const editorRel =
    process.platform === "win32"
      ? "target/release/editor.exe"
      : "target/release/editor";
  const runTargetsFixture = (extraFpRel) => {
    const prep = prepareLaunchWorktree(repo, added.commit);
    const editorPath = join(prep.cwd, editorRel);
    const appBinPath = join(prep.cwd, binRel);
    const okFp1 = join(
      prep.cwd,
      "target/release/.fingerprint/app-bin-0123456789abcdef/bin-editor.json",
    );
    const okFp2 = join(
      prep.cwd,
      "target/release/.fingerprint/tools-0123456789abcdef/bin-app-bin.json",
    );
    for (const p of [editorPath, appBinPath]) {
      mkdirSync(join(p, ".."), { recursive: true });
      writeFileSync(p, "payload\n");
    }
    for (const p of [okFp1, okFp2]) {
      mkdirSync(join(p, ".."), { recursive: true });
      writeFileSync(
        p,
        JSON.stringify({
          rustc: 12345,
          target: 1,
          profile: 1,
          path: 1,
          deps: [],
          local: [],
        }) + "\n",
      );
    }
    let extraPath;
    if (extraFpRel) {
      extraPath = join(prep.cwd, extraFpRel);
      mkdirSync(join(extraPath, ".."), { recursive: true });
      writeFileSync(extraPath, "user note\n");
    }
    prep.recordArtifacts({
      kind: "cargo",
      reportedFiles: [editorPath, appBinPath],
      buildScriptOutDirs: [],
      reportedTargets: [
        {
          packageName: "app-bin",
          targetName: "editor",
          kinds: ["bin"],
          files: [editorPath],
        },
        {
          packageName: "tools",
          targetName: "app-bin",
          kinds: ["bin"],
          files: [appBinPath],
        },
      ],
    });
    prep.release();
    return { cwd: prep.cwd, extraPath };
  };

  // Positive control: both matching package-target fingerprints record a manifest and prune cleanly.
  const positiveTargets = runTargetsFixture();
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [added.commit],
  );
  assert.equal(existsSync(positiveTargets.cwd), false);

  // Isolated negatives: cross-package target, wrong target kind, AND hyphen/underscore package
  // name collision (.fingerprint/app_bin-.../bin-editor.json when package is "app-bin") must be rejected.
  for (const badFpRel of [
    "target/release/.fingerprint/app-bin-0123456789abcdef/bin-app-bin.json",
    "target/release/.fingerprint/app-bin-0123456789abcdef/lib-editor.json",
    "target/release/.fingerprint/app_bin-0123456789abcdef/bin-editor.json",
  ]) {
    const crossPackage = runTargetsFixture(badFpRel);
    const crossReceipt = JSON.parse(readFileSync(receiptPath, "utf8"));
    assert.equal(
      existsSync(
        join(
          ownersDir,
          added.commit + "-" + crossReceipt.generation + ".artifacts.json",
        ),
      ),
      false,
      "Expected manifest refusal for " + badFpRel,
    );
    assert.deepEqual(
      pruneUnusedLaunchCopies(repo, {
        keepCommit: removed.commit,
        runningProcesses: () => ({ commands: [], cwds: [] }),
      }).pruned,
      [],
    );
    assert.equal(existsSync(crossPackage.extraPath), true);
    git(repo, "worktree", "remove", "--force", crossPackage.cwd);
  }

  // 1b. Build-script positive control (non-empty out_dir + verified output-build-script-build)
  //     followed by isolated negative cases (output-notes.json, dep-build-script-build-script-build.json).
  const runBuildScriptFixture = (fpFile) => {
    const prep = prepareLaunchWorktree(repo, added.commit);
    const buildAppBin = join(prep.cwd, binRel);
    const buildOutDir = join(
      prep.cwd,
      "target/release/build/app-bin-0123456789abcdef/out",
    );
    const outFile = join(buildOutDir, "gen.rs");
    const fpPath = join(
      prep.cwd,
      "target/release/.fingerprint/app-bin-0123456789abcdef",
      fpFile,
    );
    mkdirSync(join(buildAppBin, ".."), { recursive: true });
    mkdirSync(buildOutDir, { recursive: true });
    mkdirSync(join(fpPath, ".."), { recursive: true });
    writeFileSync(buildAppBin, "bin\n");
    writeFileSync(outFile, "// generated\n");
    writeFileSync(
      fpPath,
      fpFile === "output-build-script-build"
        ? join(
            prep.cwd,
            "target/release/build/app-bin-0123456789abcdef/output",
          ) + "\n"
        : "fp-content\n",
    );
    if (fpFile === "output-build-script-build") {
      writeFileSync(
        join(fpPath, "..", "run-build-script-build-script-build.json"),
        JSON.stringify({
          rustc: 123456,
          target: 1,
          profile: 2,
          path: 3,
          deps: [],
          local: [],
        }) + "\n",
      );
    }
    prep.recordArtifacts({
      kind: "cargo",
      reportedFiles: [buildAppBin],
      buildScriptOutDirs: [buildOutDir],
    });
    prep.release();
    return { cwd: prep.cwd, fpPath };
  };

  const positiveBuildFp = runBuildScriptFixture("output-build-script-build");
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [added.commit],
  );
  assert.equal(existsSync(positiveBuildFp.cwd), false);

  for (const badBuildFpFile of [
    "output-notes.json",
    "dep-build-script-build-script-build.json",
  ]) {
    const negBuildFp = runBuildScriptFixture(badBuildFpFile);
    assert.deepEqual(
      pruneUnusedLaunchCopies(repo, {
        keepCommit: removed.commit,
        runningProcesses: () => ({ commands: [], cwds: [] }),
      }).pruned,
      [],
      "Expected build-script fingerprint filename to be rejected: " +
        badBuildFpFile,
    );
    assert.equal(existsSync(negBuildFp.fpPath), true);
    git(repo, "worktree", "remove", "--force", negBuildFp.cwd);
  }

  // 2. Tracked-only copy with valid JSON manifest containing corrupt schema (arrays for files/symlinks,
  //    non-string dirs, extra userNotes key) must fail closed and preserve both worktree and manifest.
  const preparedBadSchema = prepareLaunchWorktree(repo, added.commit);
  preparedBadSchema.recordArtifacts({ kind: "none" });
  preparedBadSchema.release();
  const badSchemaReceipt = JSON.parse(readFileSync(receiptPath, "utf8"));
  const badSchemaManifestPath = join(
    ownersDir,
    added.commit + "-" + badSchemaReceipt.generation + ".artifacts.json",
  );
  const corruptValidJson =
    JSON.stringify({
      schemaVersion: 1,
      kind: "launch-artifacts",
      generation: badSchemaReceipt.generation,
      commit: added.commit,
      path: preparedBadSchema.cwd,
      files: [],
      symlinks: [],
      dirs: [42],
      userNotes: "keep this",
    }) + "\n";
  writeFileSync(badSchemaManifestPath, corruptValidJson);
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(preparedBadSchema.cwd), true);
  assert.equal(readFileSync(badSchemaManifestPath, "utf8"), corruptValidJson);
  git(repo, "worktree", "remove", "--force", preparedBadSchema.cwd);
  rmSync(badSchemaManifestPath);

  // 3. External hard link to an active-launch marker must prevent release() from unlinking it,
  //    leaving the external alias's link count at 2.
  const beforeActive = new Set(
    existsSync(activeDir) ? readdirSync(activeDir) : [],
  );
  const preparedLinkedActive = prepareLaunchWorktree(repo, added.commit);
  const createdActive = readdirSync(activeDir).filter(
    (name) => !beforeActive.has(name),
  );
  assert.equal(createdActive.length, 1);
  const activeMarkerPath = join(activeDir, createdActive[0]);
  const activeAlias = join(root, "external-active-alias.json");
  linkSync(activeMarkerPath, activeAlias);
  preparedLinkedActive.release();
  assert.equal(existsSync(activeMarkerPath), true);
  assert.equal(lstatSync(activeAlias, { bigint: true }).nlink, 2n);
  rmSync(activeAlias);
  rmSync(activeMarkerPath);
  git(repo, "worktree", "remove", "--force", preparedLinkedActive.cwd);

  // 4. Separate byte-preservation tests for stale receipts with:
  //    (a) invalid UUIDv4 generation (36 hyphens),
  //    (b) an extra user key on an otherwise complete receipt, and
  //    (c) exactly one missing required key.
  const completeBaseline = JSON.parse(readFileSync(receiptPath, "utf8"));
  const missingOneKey = { ...completeBaseline };
  delete missingOneKey.adminDirIno;
  for (const variant of [
    { ...completeBaseline, generation: "-".repeat(36) },
    { ...completeBaseline, userNotes: "keep-extra-key" },
    missingOneKey,
  ]) {
    const raw = JSON.stringify(variant, null, 2) + "\n";
    writeFileSync(receiptPath, raw);
    const prep = prepareLaunchWorktree(repo, added.commit);
    prep.release();
    assert.equal(readFileSync(receiptPath, "utf8"), raw);
    git(repo, "worktree", "remove", "--force", prep.cwd);
  }
  rmSync(receiptPath);

  // 5. Existing launch-quarantine directory permissions must never be mutated:
  //    0o750 survives unchanged while pruning succeeds; world-writable 0o777 fails closed unchanged.
  if (process.platform !== "win32") {
    const quarantineRoot = join(common, "agent-native", "launch-quarantine");
    const copyMode750 = createLauncherCopy(added.commit);
    mkdirSync(quarantineRoot, { recursive: true });
    chmodSync(quarantineRoot, 0o750);
    assert.deepEqual(
      pruneUnusedLaunchCopies(repo, {
        keepCommit: removed.commit,
        runningProcesses: () => ({ commands: [], cwds: [] }),
      }).pruned,
      [added.commit],
    );
    assert.equal(existsSync(copyMode750), false);
    assert.equal(lstatSync(quarantineRoot).mode & 0o777, 0o750);

    const copyMode777 = createLauncherCopy(added.commit);
    chmodSync(quarantineRoot, 0o777);
    assert.deepEqual(
      pruneUnusedLaunchCopies(repo, {
        keepCommit: removed.commit,
        runningProcesses: () => ({ commands: [], cwds: [] }),
      }).pruned,
      [],
    );
    assert.equal(existsSync(copyMode777), true);
    assert.equal(lstatSync(quarantineRoot).mode & 0o777, 0o777);
    chmodSync(quarantineRoot, 0o700);
  }
});

test("pruneUnusedLaunchCopies enforces manifest continuity across passes, strict admin markers, safe lease cleanup, and malformed Desktop state warnings", (t) => {
  const { root, home, repo, env, makeMod, call, createLauncherCopy } =
    setupFixture(t);
  const modDir = makeMod("first");
  const added = call(["add", modDir, "--repo", repo]);
  const removed = call(["remove", "first", "--repo", repo]);
  const { common } = rootOf(repo);
  const ownersDir = join(common, "agent-native", "launch-owners");
  const receiptPath = join(ownersDir, added.commit + ".json");

  // 1. Manifest continuity across authorization passes:
  //    (a) byte-identical replacement on a new inode,
  //    (b) disappearance between passes,
  //    (c) same-inode modification between passes, and
  //    (d) appearance of a manifest on a previously manifest-less copy.
  for (const mode of ["replace-inode", "disappear", "same-inode-modify"]) {
    const copyDir = createLauncherCopy(added.commit);
    const receipt = JSON.parse(readFileSync(receiptPath, "utf8"));
    const manifestPath = join(
      ownersDir,
      added.commit + "-" + receipt.generation + ".artifacts.json",
    );
    const origBytes = readFileSync(manifestPath);
    let calls = 0;
    const res = pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => {
        calls += 1;
        if (calls === 2) {
          if (mode === "replace-inode") {
            const moved = join(root, "moved-manifest-" + mode);
            renameSync(manifestPath, moved);
            writeFileSync(manifestPath, origBytes);
          } else if (mode === "disappear") {
            rmSync(manifestPath);
          } else if (mode === "same-inode-modify") {
            // Valid JSON with trailing newline on the same inode -> digest changes!
            writeFileSync(
              manifestPath,
              Buffer.concat([origBytes, Buffer.from("\n")]),
            );
          }
        }
        return { commands: [], cwds: [] };
      },
    });
    assert.deepEqual(res.pruned, [], "Expected rejection for " + mode);
    assert.equal(existsSync(copyDir), true);
    if (mode !== "disappear") {
      assert.equal(existsSync(manifestPath), true);
    }
    git(repo, "worktree", "remove", "--force", copyDir);
    if (existsSync(manifestPath)) rmSync(manifestPath);
  }

  // (d) Manifest appearing between pass 1 and pass 2 on a manifest-less copy.
  const prepNoManifest = prepareLaunchWorktree(repo, added.commit);
  prepNoManifest.release();
  const noManifestReceipt = JSON.parse(readFileSync(receiptPath, "utf8"));
  const appearedManifestPath = join(
    ownersDir,
    added.commit + "-" + noManifestReceipt.generation + ".artifacts.json",
  );
  assert.equal(existsSync(appearedManifestPath), false);
  let appearCalls = 0;
  const appearRes = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => {
      appearCalls += 1;
      if (appearCalls === 2) {
        writeFileSync(
          appearedManifestPath,
          JSON.stringify({
            schemaVersion: 1,
            kind: "launch-artifacts",
            generation: noManifestReceipt.generation,
            commit: added.commit,
            path: prepNoManifest.cwd,
            files: {},
            symlinks: {},
            dirs: {},
          }),
        );
      }
      return { commands: [], cwds: [] };
    },
  });
  assert.deepEqual(appearRes.pruned, []);
  assert.equal(existsSync(prepNoManifest.cwd), true);
  assert.equal(existsSync(appearedManifestPath), true);
  rmSync(appearedManifestPath);
  git(repo, "worktree", "remove", "--force", prepNoManifest.cwd);

  // 2. Extra user data in <adminDir>/agent-native-launch-owner must fail closed and survive byte-for-byte.
  const copyAdmin = createLauncherCopy(added.commit);
  const adminReceipt = JSON.parse(readFileSync(receiptPath, "utf8"));
  const adminMarkerPath = join(
    adminReceipt.gitDir,
    "agent-native-launch-owner",
  );
  const modifiedAdminMarker =
    JSON.stringify(
      {
        ...JSON.parse(readFileSync(adminMarkerPath, "utf8")),
        userNotes: "keep this",
      },
      null,
      2,
    ) + "\n";
  writeFileSync(adminMarkerPath, modifiedAdminMarker);
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(copyAdmin), true);
  assert.equal(readFileSync(adminMarkerPath, "utf8"), modifiedAdminMarker);
  git(repo, "worktree", "remove", "--force", copyAdmin);

  // 3. Writer lease release must never delete unrelated files or mutate external hard links inside writer/.
  const copyLease = createLauncherCopy(added.commit);
  const writerDir = join(common, "agent-native", "writer");
  const strayLeaseFile = join(writerDir, "keep-note.txt");
  pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => {
      writeFileSync(strayLeaseFile, "do-not-delete\n");
      return undefined;
    },
  });
  assert.equal(existsSync(strayLeaseFile), true);
  assert.equal(readFileSync(strayLeaseFile, "utf8"), "do-not-delete\n");
  rmSync(writerDir, { recursive: true, force: true });

  const ownerAlias = join(root, "external-lease-owner-alias");
  pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => {
      linkSync(join(writerDir, "owner"), ownerAlias);
      return undefined;
    },
  });
  assert.equal(existsSync(ownerAlias), true);
  assert.equal(lstatSync(ownerAlias, { bigint: true }).nlink, 2n);
  rmSync(ownerAlias);
  rmSync(writerDir, { recursive: true, force: true });

  // 4. Malformed Desktop native-apps/<id>/state.json (non-integer installedAt) must fail closed,
  //    while legitimate uninstalled state (installedAt: null) allows pruning.
  const fakeT3Home = join(home, ".agent-native-desktop");
  const nativeStateDir = join(
    fakeT3Home,
    "userdata",
    "launcher-packages",
    "native-apps",
    "broken-app",
  );
  mkdirSync(nativeStateDir, { recursive: true });
  const nativeStateFile = join(nativeStateDir, "state.json");
  const runPruneIsolated = () =>
    spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `import { pruneUnusedLaunchCopies } from ${JSON.stringify(new URL("../src/apps.ts", import.meta.url).href)};
         const res = pruneUnusedLaunchCopies(${JSON.stringify(repo)}, {
           keepCommit: ${JSON.stringify(removed.commit)},
           runningProcesses: () => ({ commands: [], cwds: [] }),
         });
         console.log(JSON.stringify(res));`,
      ],
      { env, encoding: "utf8" },
    );

  writeFileSync(
    nativeStateFile,
    JSON.stringify({ installedAt: "corrupt", enabledMods: [] }),
  );
  const corruptDesktopRes = runPruneIsolated();
  assert.equal(
    corruptDesktopRes.status,
    0,
    corruptDesktopRes.stderr || corruptDesktopRes.stdout,
  );
  assert.deepEqual(JSON.parse(corruptDesktopRes.stdout).pruned, []);
  assert.equal(existsSync(copyLease), true);

  writeFileSync(
    nativeStateFile,
    JSON.stringify({ installedAt: null, enabledMods: [] }),
  );
  const uninstalledDesktopRes = runPruneIsolated();
  assert.equal(
    uninstalledDesktopRes.status,
    0,
    uninstalledDesktopRes.stderr || uninstalledDesktopRes.stdout,
  );
  assert.deepEqual(JSON.parse(uninstalledDesktopRes.stdout).pruned, [
    added.commit,
  ]);
  assert.equal(existsSync(copyLease), false);
});

test("pruneUnusedLaunchCopies handles consecutive in-process leases, preexisting empty writer dirs, replacement artifact dirs, and empty switch-app edition IDs", (t) => {
  const { root, home, repo, env, makeMod, createLauncherCopy } =
    setupFixture(t);
  const { common } = rootOf(repo);

  // 1. Consecutive in-process lease acquisitions: apply mod via project().change(), launch-prepare,
  //    remove mod via project().change(), and prune — all within one single Node process.
  const modDir = makeMod("inproc");
  const inProcRes = spawnSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `import { localMod } from ${JSON.stringify(new URL("../src/packages.ts", import.meta.url).href)};
       import { project } from ${JSON.stringify(new URL("../src/transaction.ts", import.meta.url).href)};
       import { prepareLaunchWorktree, pruneUnusedLaunchCopies } from ${JSON.stringify(new URL("../src/apps.ts", import.meta.url).href)};
       const mod = localMod(${JSON.stringify(modDir)});
       const applied = project(${JSON.stringify(repo)}).change([mod]);
       const prep = prepareLaunchWorktree(${JSON.stringify(repo)}, applied.commit);
       prep.release();
       const afterRemove = project(${JSON.stringify(repo)}).change([], ["inproc"]);
       const pruned = pruneUnusedLaunchCopies(${JSON.stringify(repo)}, {
         keepCommit: afterRemove.commit,
         runningProcesses: () => ({ commands: [], cwds: [] }),
       });
       console.log(JSON.stringify({ appliedCommit: applied.commit, afterRemoveCommit: afterRemove.commit, launchCwd: prep.cwd, pruned: pruned.pruned }));`,
    ],
    { env, encoding: "utf8" },
  );
  assert.equal(inProcRes.status, 0, inProcRes.stderr || inProcRes.stdout);
  const inProcData = JSON.parse(inProcRes.stdout);
  const applied = { commit: inProcData.appliedCommit };
  const afterRemove = { commit: inProcData.afterRemoveCommit };
  assert.deepEqual(inProcData.pruned, [applied.commit]);
  assert.equal(existsSync(inProcData.launchCwd), false);

  // 2. Preexisting empty agent-native/writer/ directory must NOT be overwritten by acquireLease(),
  //    preserving its original (dev, ino) intact.
  const writerDir = join(common, "agent-native", "writer");
  assert.equal(existsSync(writerDir), false);
  mkdirSync(writerDir, { mode: 0o700 });
  const beforeWriterStat = lstatSync(writerDir, { bigint: true });
  assert.throws(
    () => withLease(common, () => "unreachable"),
    /Repository is busy or its lease cannot be verified/,
  );
  const afterWriterStat = lstatSync(writerDir, { bigint: true });
  assert.equal(afterWriterStat.dev, beforeWriterStat.dev);
  assert.equal(afterWriterStat.ino, beforeWriterStat.ino);
  rmSync(writerDir, { recursive: true, force: true });

  // 3. Replacing a recorded empty Cargo structural directory (target/release/deps/) with a new inode
  //    must fail authorization and preserve both the worktree and the replacement directory.
  const prepArtDir = prepareLaunchWorktree(repo, applied.commit);
  const binRel =
    process.platform === "win32"
      ? "target/release/app-bin.exe"
      : "target/release/app-bin";
  const binPath = join(prepArtDir.cwd, binRel);
  const depsDir = join(prepArtDir.cwd, "target", "release", "deps");
  mkdirSync(depsDir, { recursive: true });
  writeFileSync(binPath, "bin\n");
  prepArtDir.recordArtifacts({
    kind: "cargo",
    reportedFiles: [binPath],
    buildScriptOutDirs: [],
  });
  prepArtDir.release();

  const movedDeps = join(root, "moved-original-deps");
  renameSync(depsDir, movedDeps);
  mkdirSync(depsDir, { mode: 0o700 });
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: afterRemove.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(prepArtDir.cwd), true);
  assert.equal(existsSync(depsDir), true);
  rmSync(depsDir, { recursive: true, force: true });
  renameSync(movedDeps, depsDir);
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: afterRemove.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [applied.commit],
  );
  assert.equal(existsSync(prepArtDir.cwd), false);

  // 4. Isolated malformed switch-app editions.json ({"active":""} with absent installedAt) for
  //    BOTH dbeaver and appflowy must emit a warning and fail closed during pruning.
  const copySwitch = createLauncherCopy(applied.commit);
  const fakeLauncherRoot = join(
    home,
    ".agent-native-desktop",
    "userdata",
    "launcher-packages",
  );
  const runPruneIsolated = () =>
    spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `import { pruneUnusedLaunchCopies } from ${JSON.stringify(new URL("../src/apps.ts", import.meta.url).href)};
         const res = pruneUnusedLaunchCopies(${JSON.stringify(repo)}, {
           keepCommit: ${JSON.stringify(afterRemove.commit)},
           runningProcesses: () => ({ commands: [], cwds: [] }),
         });
         console.log(JSON.stringify(res));`,
      ],
      { env, encoding: "utf8" },
    );

  for (const appId of ["dbeaver", "appflowy"]) {
    const srcDir = join(fakeLauncherRoot, appId, "source");
    mkdirSync(srcDir, { recursive: true });
    writeFileSync(
      join(srcDir, "editions.json"),
      JSON.stringify({ active: "" }),
    );
    const blocked = runPruneIsolated();
    assert.equal(blocked.status, 0, blocked.stderr || blocked.stdout);
    assert.deepEqual(
      JSON.parse(blocked.stdout).pruned,
      [],
      "Expected empty editions.json active ID to block pruning for " + appId,
    );
    assert.equal(existsSync(copySwitch), true);
    rmSync(join(fakeLauncherRoot, appId), { recursive: true, force: true });
  }

  // Once malformed switch-app pointers are gone, pruning succeeds.
  const unblocked = runPruneIsolated();
  assert.equal(unblocked.status, 0, unblocked.stderr || unblocked.stdout);
  assert.deepEqual(JSON.parse(unblocked.stdout).pruned, [applied.commit]);
  assert.equal(existsSync(copySwitch), false);
});

test("pruneUnusedLaunchCopies protects scratch-index replacements, bundle .d sidecars, replaced tracked/admin dirs, Desktop registry anomalies, non-Git stock revisions, and same-inode receipt rewrites", (t) => {
  const { root, home, repo, env, makeMod, call, createLauncherCopy } =
    setupFixture(t, { "nested/file.txt": "tracked-nested\n" });
  const modDir = makeMod("r14");
  const added = call(["add", modDir, "--repo", repo]);
  const removed = call(["remove", "r14", "--repo", repo]);
  const { common } = rootOf(repo);
  const ownersDir = join(common, "agent-native", "launch-owners");
  const receiptPath = join(ownersDir, added.commit + ".json");

  // 1. Scratch index cleanup must reject both a valid-looking replacement Git DIRC index
  //    AND a substituted writer/ directory inode.
  const leaseDir = join(root, "lease-writer");
  mkdirSync(leaseDir, { mode: 0o700 });
  const leaseDirStat = lstatSync(leaseDir, { bigint: true });
  const leaseDirIdentity = { dev: leaseDirStat.dev, ino: leaseDirStat.ino };
  const scratchName = "test.index";
  const scratchPath = join(leaseDir, scratchName);
  const origDirc = Buffer.from("DIRC\x00\x00\x00\x02\x00\x00\x00\x00");
  writeFileSync(scratchPath, origDirc);
  const captured = captureVerifiedScratchIndex(
    leaseDir,
    leaseDirIdentity,
    scratchName,
  );
  assert.ok(captured);

  // (a) Replace with another valid single-link DIRC file -> must refuse and preserve replacement.
  const replacementDirc = Buffer.from("DIRC\x00\x00\x00\x02\x00\x00\x00\x01");
  rmSync(scratchPath);
  writeFileSync(scratchPath, replacementDirc);
  assert.equal(
    removeVerifiedLeaseScratchIndex(
      leaseDir,
      leaseDirIdentity,
      scratchName,
      captured,
    ),
    false,
  );
  assert.deepEqual(readFileSync(scratchPath), replacementDirc);

  // (b) Substitute leaseDir with a new directory inode containing the original DIRC file -> must refuse.
  rmSync(scratchPath);
  writeFileSync(scratchPath, origDirc);
  const capturedForSwap = captureVerifiedScratchIndex(
    leaseDir,
    leaseDirIdentity,
    scratchName,
  );
  assert.ok(capturedForSwap);
  const movedLeaseDir = join(root, "moved-lease-writer");
  renameSync(leaseDir, movedLeaseDir);
  mkdirSync(leaseDir, { mode: 0o700 });
  renameSync(join(movedLeaseDir, scratchName), scratchPath);
  assert.equal(
    removeVerifiedLeaseScratchIndex(
      leaseDir,
      leaseDirIdentity,
      scratchName,
      capturedForSwap,
    ),
    false,
  );
  assert.deepEqual(readFileSync(scratchPath), origDirc);

  // 2. Bundle files (Info.plist) are accepted at exact path only; Info.plist.d sidecar is rejected.
  const binRel =
    process.platform === "win32"
      ? "target/release/app-bin.exe"
      : "target/release/app-bin";
  const runBundleFixture = (includeSidecar) => {
    const prep = prepareLaunchWorktree(repo, added.commit);
    const appBin = join(prep.cwd, binRel);
    const infoPlist = join(
      prep.cwd,
      "target",
      "My FigCraft.app",
      "Contents",
      "Info.plist",
    );
    mkdirSync(join(appBin, ".."), { recursive: true });
    mkdirSync(join(infoPlist, ".."), { recursive: true });
    writeFileSync(appBin, "bin\n");
    writeFileSync(infoPlist, "<plist/>\n");
    const sidecar = infoPlist + ".d";
    if (includeSidecar) writeFileSync(sidecar, "stray sidecar\n");
    prep.recordArtifacts({
      kind: "cargo",
      reportedFiles: [appBin],
      bundleFiles: [infoPlist],
      buildScriptOutDirs: [],
    });
    prep.release();
    return { cwd: prep.cwd, sidecar };
  };
  const bundleOk = runBundleFixture(false);
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [added.commit],
  );
  assert.equal(existsSync(bundleOk.cwd), false);

  const bundleBadSidecar = runBundleFixture(true);
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(bundleBadSidecar.sidecar), true);
  git(repo, "worktree", "remove", "--force", bundleBadSidecar.cwd);

  // 3. Replacing a tracked subdirectory (nested/) with a new inode containing identical tracked files,
  //    OR introducing an empty <adminDir>/refs/bisect not present at creation, must prevent pruning.
  const copyDirs = createLauncherCopy(added.commit);
  const nestedDir = join(copyDirs, "nested");
  const movedNested = join(root, "moved-tracked-nested");
  renameSync(nestedDir, movedNested);
  mkdirSync(nestedDir, { mode: 0o700 });
  cpSync(join(movedNested, "file.txt"), join(nestedDir, "file.txt"));
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(copyDirs), true);
  rmSync(nestedDir, { recursive: true, force: true });
  renameSync(movedNested, nestedDir);

  const dirsReceipt = JSON.parse(readFileSync(receiptPath, "utf8"));
  const adminRefsDir = join(dirsReceipt.gitDir, "refs");
  const hadAdminRefs = existsSync(adminRefsDir);
  const bisectDir = join(adminRefsDir, "bisect");
  mkdirSync(bisectDir, { recursive: true });
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(copyDirs), true);
  assert.equal(existsSync(bisectDir), true);
  rmSync(hadAdminRefs ? bisectDir : adminRefsDir, {
    recursive: true,
    force: true,
  });

  // 4. Same-inode receipt rewrite during post-quarantine revalidation (raw-byte SHA-256 change)
  //    must fail closed and preserve both worktree and receipt.
  const origReceiptBytes = readFileSync(receiptPath);
  let receiptRewriteCalls = 0;
  const receiptRewriteRes = pruneUnusedLaunchCopies(repo, {
    keepCommit: removed.commit,
    runningProcesses: () => {
      receiptRewriteCalls += 1;
      if (receiptRewriteCalls === 2) {
        writeFileSync(
          receiptPath,
          Buffer.concat([origReceiptBytes, Buffer.from("\n")]),
        );
      }
      return { commands: [], cwds: [] };
    },
  });
  assert.deepEqual(receiptRewriteRes.pruned, []);
  assert.equal(existsSync(copyDirs), true);
  writeFileSync(receiptPath, origReceiptBytes);

  // 5. Desktop registry anomalies (editor-stock replaced by a regular file; symlink in native-apps)
  //    AND valid non-Git Desktop editor-stock referencing added.commit must all block pruning.
  const fakeLauncherRoot = join(
    home,
    ".agent-native-desktop",
    "userdata",
    "launcher-packages",
  );
  const runPruneIsolated = () =>
    spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `import { pruneUnusedLaunchCopies } from ${JSON.stringify(new URL("../src/apps.ts", import.meta.url).href)};
         const res = pruneUnusedLaunchCopies(${JSON.stringify(repo)}, {
           keepCommit: ${JSON.stringify(removed.commit)},
           runningProcesses: () => ({ commands: [], cwds: [] }),
         });
         console.log(JSON.stringify(res));`,
      ],
      { env, encoding: "utf8" },
    );

  // (a) launcher-packages/editor-stock replaced by a regular file -> warning -> preserved.
  mkdirSync(fakeLauncherRoot, { recursive: true });
  const editorStockPath = join(fakeLauncherRoot, "editor-stock");
  writeFileSync(editorStockPath, "not-a-directory\n");
  const fileStockRes = runPruneIsolated();
  assert.equal(
    fileStockRes.status,
    0,
    fileStockRes.stderr || fileStockRes.stdout,
  );
  assert.deepEqual(JSON.parse(fileStockRes.stdout).pruned, []);
  assert.equal(existsSync(copyDirs), true);
  rmSync(editorStockPath);

  // (b) Symlink inside launcher-packages/native-apps -> warning -> preserved.
  if (process.platform !== "win32") {
    const nativeAppsDir = join(fakeLauncherRoot, "native-apps");
    const realTarget = join(root, "symlinked-desktop-target");
    mkdirSync(nativeAppsDir, { recursive: true });
    mkdirSync(realTarget, { recursive: true });
    symlinkSync(realTarget, join(nativeAppsDir, "linked-app"));
    const symRes = runPruneIsolated();
    assert.equal(symRes.status, 0, symRes.stderr || symRes.stdout);
    assert.deepEqual(JSON.parse(symRes.stdout).pruned, []);
    assert.equal(existsSync(copyDirs), true);
    rmSync(nativeAppsDir, { recursive: true, force: true });
  }

  // (c) Valid NON-GIT Desktop editor-stock install referencing added.commit via stock.json revision
  //     must protect added.commit even with no .git directory inside the stock folder.
  const stockSha = "b".repeat(64);
  const stockAppDir = join(editorStockPath, "non-git-editor");
  const stockRevDir = join(stockAppDir, stockSha);
  mkdirSync(stockRevDir, { recursive: true });
  writeFileSync(
    join(stockAppDir, "active.json"),
    JSON.stringify({ sha256: stockSha }),
  );
  writeFileSync(
    join(stockRevDir, "stock.json"),
    JSON.stringify({ revision: added.commit, version: "1.0.0" }),
  );
  assert.equal(existsSync(join(stockRevDir, ".git")), false);
  const nonGitStockRes = runPruneIsolated();
  assert.equal(
    nonGitStockRes.status,
    0,
    nonGitStockRes.stderr || nonGitStockRes.stdout,
  );
  assert.deepEqual(JSON.parse(nonGitStockRes.stdout).pruned, []);
  assert.equal(existsSync(copyDirs), true);
  rmSync(editorStockPath, { recursive: true, force: true });

  // Once Desktop anomalies and references are removed, the intact copy prunes cleanly.
  const finalPruned = runPruneIsolated();
  assert.equal(finalPruned.status, 0, finalPruned.stderr || finalPruned.stdout);
  assert.deepEqual(JSON.parse(finalPruned.stdout).pruned, [added.commit]);
  assert.equal(existsSync(copyDirs), false);
});

test("pruneUnusedLaunchCopies enforces scratch recapture safety, duplicate Desktop IDs, strict registries, all Git refs, Cargo auxiliary content/hash binding, creation-time file inodes, bidirectional sets, and active-marker content checks", (t) => {
  const { root, repo, makeMod, call, createLauncherCopy } = setupFixture(t);
  const firstMod = makeMod("first");
  const addedA = call(["add", firstMod, "--repo", repo]);
  const removedA = call(["remove", "first", "--repo", repo]);
  const secondMod = makeMod("second", "other.txt", "second\n");
  const addedB = call(["add", secondMod, "--repo", repo]);
  const removedB = call(["remove", "second", "--repo", repo]);
  const { common } = rootOf(repo);
  const ownersDir = join(common, "agent-native", "launch-owners");
  const activeDir = join(common, "agent-native", "launch-active");

  // 1. Scratch-index recapture verification rejects pre-dropped files and mid-sequence replacements.
  withLease(common, (id, directory, directoryIdentity) => {
    const scratchName = id + ".index";
    const scratchPath = join(directory, scratchName);
    assert.equal(
      verifyScratchIndexUnchanged(
        directory,
        directoryIdentity,
        scratchName,
        undefined,
      ),
      true,
    );
    const dircA = Buffer.concat([
      Buffer.from("DIRC", "ascii"),
      Buffer.alloc(24, 1),
    ]);
    writeFileSync(scratchPath, dircA);
    // Unexpected pre-existing file before first write must fail closed rather than be adopted.
    assert.equal(
      verifyScratchIndexUnchanged(
        directory,
        directoryIdentity,
        scratchName,
        undefined,
      ),
      false,
    );
    const captured = captureVerifiedScratchIndex(
      directory,
      directoryIdentity,
      scratchName,
    );
    assert.ok(captured);
    assert.equal(
      verifyScratchIndexUnchanged(
        directory,
        directoryIdentity,
        scratchName,
        captured,
      ),
      true,
    );
    // Replacing the scratch file with another valid DIRC index mid-sequence must fail unchanged check.
    rmSync(scratchPath);
    const dircB = Buffer.concat([
      Buffer.from("DIRC", "ascii"),
      Buffer.alloc(24, 2),
    ]);
    writeFileSync(scratchPath, dircB);
    assert.equal(
      verifyScratchIndexUnchanged(
        directory,
        directoryIdentity,
        scratchName,
        captured,
      ),
      false,
    );
    rmSync(scratchPath);
  });

  // 2. Active-launch marker in-place rewrite (same inode, different bytes) must NOT be deleted on release(),
  //    and release() must be idempotent.
  const activePrep = prepareLaunchWorktree(repo, addedA.commit);
  const markerFiles = readdirSync(activeDir).filter((n) =>
    n.startsWith(addedA.commit + "-"),
  );
  assert.equal(markerFiles.length, 1);
  const markerPath = join(activeDir, markerFiles[0]);
  const originalIno = lstatSync(markerPath, { bigint: true }).ino;
  writeFileSync(markerPath, '{"user":"unrelated-rewrite"}\n');
  assert.equal(lstatSync(markerPath, { bigint: true }).ino, originalIno);
  activePrep.release();
  activePrep.release();
  assert.equal(existsSync(markerPath), true);
  assert.equal(
    readFileSync(markerPath, "utf8"),
    '{"user":"unrelated-rewrite"}\n',
  );
  rmSync(markerPath);
  git(repo, "worktree", "remove", "--force", activePrep.cwd);

  // 3. Ordinary local branch AND annotated tag pointing to a launch commit must protect it.
  const refLaunch = createLauncherCopy(addedA.commit);
  git(repo, "branch", "keep-local-branch", addedA.commit);
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removedB.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(refLaunch), true);
  git(repo, "branch", "-D", "keep-local-branch");

  git(repo, "tag", "-a", "v-keep-annotated", "-m", "keep", addedA.commit);
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removedB.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(refLaunch), true);
  git(repo, "tag", "-d", "v-keep-annotated");
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removedB.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [addedA.commit],
  );
  assert.equal(existsSync(refLaunch), false);

  // 4. Replacing a tracked file, <adminDir>/HEAD, or <worktreeDir>/.git with a distinct single-link inode
  //    containing IDENTICAL bytes must fail closed and preserve the launch copy.
  const inodeLaunch = createLauncherCopy(addedA.commit);
  const inodeReceipt = JSON.parse(
    readFileSync(join(ownersDir, addedA.commit + ".json"), "utf8"),
  );
  const trackedFile = join(inodeLaunch, "other.txt");
  const trackedBytes = readFileSync(trackedFile);
  const savedTracked = join(root, "saved-other.txt");
  renameSync(trackedFile, savedTracked);
  writeFileSync(trackedFile, trackedBytes);
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removedB.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(inodeLaunch), true);
  rmSync(trackedFile);
  renameSync(savedTracked, trackedFile);

  const adminHead = join(inodeReceipt.gitDir, "HEAD");
  const adminHeadBytes = readFileSync(adminHead);
  const savedAdminHead = join(root, "saved-admin-head");
  renameSync(adminHead, savedAdminHead);
  writeFileSync(adminHead, adminHeadBytes);
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removedB.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(inodeLaunch), true);
  rmSync(adminHead);
  renameSync(savedAdminHead, adminHead);

  const dotGitFile = join(inodeLaunch, ".git");
  const dotGitBytes = readFileSync(dotGitFile);
  const savedDotGit = join(root, "saved-dot-git");
  renameSync(dotGitFile, savedDotGit);
  writeFileSync(dotGitFile, dotGitBytes);
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removedB.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(inodeLaunch), true);
  rmSync(dotGitFile);
  renameSync(savedDotGit, dotGitFile);
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removedB.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [addedA.commit],
  );

  // 5. Cargo auxiliary hardening + bidirectional manifest set equality:
  //    - arbitrary .d sidecar content, wrong build-script fingerprint hash, non-JSON fingerprint file,
  //      and orphan/non-empty invoked.timestamp must be rejected;
  //    - valid Cargo dep-info .d + 0-byte invoked.timestamp alongside valid Cargo fingerprint JSON
  //      records cleanly, AND deleting a recorded artifact file or directory afterward fails closed.
  const binRel =
    process.platform === "win32"
      ? "target/release/app-bin.exe"
      : "target/release/app-bin";
  const binBase = binRel.split("/").at(-1);

  const runCargoAuxCase = (setupExtra, expectRecorded) => {
    const prep = prepareLaunchWorktree(repo, addedA.commit);
    const binPath = join(prep.cwd, binRel);
    const buildOutDir = join(
      prep.cwd,
      "target/release/build/app-bin-0123456789abcdef/out",
    );
    mkdirSync(join(binPath, ".."), { recursive: true });
    mkdirSync(buildOutDir, { recursive: true });
    writeFileSync(binPath, "bin\n");
    writeFileSync(join(buildOutDir, "gen.rs"), "// gen\n");
    const extraPath = setupExtra(prep.cwd, binPath);
    prep.recordArtifacts({
      kind: "cargo",
      reportedFiles: [binPath],
      buildScriptOutDirs: [buildOutDir],
      reportedTargets: [
        {
          packageName: "app-bin",
          targetName: "app-bin",
          kinds: ["bin"],
          files: [binPath],
        },
      ],
    });
    prep.release();
    const rec = JSON.parse(
      readFileSync(join(ownersDir, addedA.commit + ".json"), "utf8"),
    );
    const hasManifest = existsSync(
      join(ownersDir, addedA.commit + "-" + rec.generation + ".artifacts.json"),
    );
    assert.equal(hasManifest, expectRecorded);
    return { cwd: prep.cwd, extraPath };
  };

  // (a) Arbitrary non-dep-info text in <bin>.d must be rejected.
  const badDep = runCargoAuxCase((cwd, binPath) => {
    const p = binPath + ".d";
    writeFileSync(p, "my secret notes\n");
    return p;
  }, false);
  git(repo, "worktree", "remove", "--force", badDep.cwd);

  // (b) Wrong 16-hex hash for build-script fingerprint must be rejected.
  const badHashFp = runCargoAuxCase((cwd) => {
    const p = join(
      cwd,
      "target/release/.fingerprint/app-bin-deadbeefdeadbeef/output-build-script-build",
    );
    mkdirSync(join(p, ".."), { recursive: true });
    writeFileSync(p, "fp\n");
    return p;
  }, false);
  git(repo, "worktree", "remove", "--force", badHashFp.cwd);

  // (c) Non-JSON text in bin-app-bin.json must be rejected.
  const badJsonFp = runCargoAuxCase((cwd) => {
    const p = join(
      cwd,
      "target/release/.fingerprint/app-bin-0123456789abcdef/bin-app-bin.json",
    );
    mkdirSync(join(p, ".."), { recursive: true });
    writeFileSync(p, "user note\n");
    return p;
  }, false);
  git(repo, "worktree", "remove", "--force", badJsonFp.cwd);

  // (d) Orphan invoked.timestamp (no valid sibling fingerprint) must be rejected.
  const cargoTimestamp = "This file has an mtime of when this was started.";
  const orphanTs = runCargoAuxCase((cwd) => {
    const p = join(
      cwd,
      "target/release/.fingerprint/app-bin-deadbeefdeadbeef/invoked.timestamp",
    );
    mkdirSync(join(p, ".."), { recursive: true });
    writeFileSync(p, cargoTimestamp);
    return p;
  }, false);
  git(repo, "worktree", "remove", "--force", orphanTs.cwd);

  // (e) Valid Cargo .d dep-info + valid fingerprint JSON + real Cargo invoked.timestamp records cleanly,
  //     AND removing a recorded artifact file or directory afterward fails closed (bidirectional equality).
  const validCargo = runCargoAuxCase((cwd, binPath) => {
    const depFile = binPath + ".d";
    writeFileSync(depFile, binBase + ": other.txt\n");
    const fpDir = join(
      cwd,
      "target/release/.fingerprint/app-bin-0123456789abcdef",
    );
    mkdirSync(fpDir, { recursive: true });
    writeFileSync(
      join(fpDir, "bin-app-bin.json"),
      JSON.stringify({
        rustc: 99,
        target: 1,
        profile: 1,
        path: 1,
        deps: [],
        local: [],
      }) + "\n",
    );
    writeFileSync(join(fpDir, "invoked.timestamp"), cargoTimestamp);
    return depFile;
  }, true);
  // Missing recorded artifact file must fail closed.
  const savedDep = readFileSync(validCargo.extraPath);
  rmSync(validCargo.extraPath);
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removedB.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(validCargo.cwd), true);
  git(repo, "worktree", "remove", "--force", validCargo.cwd);
  assert.ok(savedDep.length > 0);

  // 6. Same-ID Desktop registrations (editor-stock protecting A + editor-source protecting B),
  //    regular files at editor-stock/<id> and native-apps/<id>, CLI dangling root symlink,
  //    and ENOTDIR on CLI state root must all fail closed / protect both commits.
  const copyA = createLauncherCopy(addedA.commit);
  const copyB = createLauncherCopy(addedB.commit);
  const fakeHome = join(root, "fake-desktop-r15");
  const fakeLauncherRoot = join(fakeHome, "userdata", "launcher-packages");
  const fakeUserHome = join(root, "fake-user-home-r15");
  const fakeCliState = join(fakeUserHome, ".agent-native", "mods");
  mkdirSync(fakeLauncherRoot, { recursive: true });
  mkdirSync(fakeCliState, { recursive: true });

  const runPruneEnv = (overrides = {}) =>
    spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `import { pruneUnusedLaunchCopies } from ${JSON.stringify(new URL("../src/apps.ts", import.meta.url).href)};
         const res = pruneUnusedLaunchCopies(${JSON.stringify(repo)}, {
           keepCommit: ${JSON.stringify(removedB.commit)},
           runningProcesses: () => ({ commands: [], cwds: [] }),
         });
         console.log(JSON.stringify(res));`,
      ],
      {
        env: {
          ...process.env,
          HOME: fakeUserHome,
          USERPROFILE: fakeUserHome,
          T3CODE_HOME: fakeHome,
          ...overrides,
        },
        encoding: "utf8",
      },
    );

  // (a) Same app ID "shared-editor" in BOTH editor-stock (addedA) AND editor-source (addedB)
  //     must protect BOTH addedA and addedB (no Map overwrite loss).
  const stockSha = "c".repeat(64);
  const stockDir = join(fakeLauncherRoot, "editor-stock", "shared-editor");
  mkdirSync(join(stockDir, stockSha), { recursive: true });
  writeFileSync(
    join(stockDir, "active.json"),
    JSON.stringify({ sha256: stockSha }),
  );
  writeFileSync(
    join(stockDir, stockSha, "stock.json"),
    JSON.stringify({ revision: addedA.commit, version: "1.0.0" }),
  );
  const sourceDir = join(fakeLauncherRoot, "editor-source", "shared-editor");
  mkdirSync(join(sourceDir, "workspace-abc123"), { recursive: true });
  writeFileSync(
    join(sourceDir, "editions.json"),
    JSON.stringify({
      active: { id: "workspace-abc123", revision: addedB.commit },
    }),
  );
  const dupIdRes = runPruneEnv();
  assert.equal(dupIdRes.status, 0, dupIdRes.stderr || dupIdRes.stdout);
  assert.deepEqual(JSON.parse(dupIdRes.stdout).pruned, []);
  assert.equal(existsSync(copyA), true);
  assert.equal(existsSync(copyB), true);
  rmSync(join(fakeLauncherRoot, "editor-stock"), {
    recursive: true,
    force: true,
  });
  rmSync(join(fakeLauncherRoot, "editor-source"), {
    recursive: true,
    force: true,
  });

  // (b) Regular file at editor-stock/figcraft must trigger strict warning and preserve both copies.
  mkdirSync(join(fakeLauncherRoot, "editor-stock"), { recursive: true });
  writeFileSync(join(fakeLauncherRoot, "editor-stock", "figcraft"), "bogus\n");
  const stockFileRes = runPruneEnv();
  assert.equal(stockFileRes.status, 0, stockFileRes.stderr);
  assert.deepEqual(JSON.parse(stockFileRes.stdout).pruned, []);
  rmSync(join(fakeLauncherRoot, "editor-stock"), {
    recursive: true,
    force: true,
  });

  // (c) Regular file at native-apps/figcraft must trigger strict warning and preserve both copies.
  mkdirSync(join(fakeLauncherRoot, "native-apps"), { recursive: true });
  writeFileSync(join(fakeLauncherRoot, "native-apps", "figcraft"), "bogus\n");
  const nativeFileRes = runPruneEnv();
  assert.equal(nativeFileRes.status, 0, nativeFileRes.stderr);
  assert.deepEqual(JSON.parse(nativeFileRes.stdout).pruned, []);
  rmSync(join(fakeLauncherRoot, "native-apps"), {
    recursive: true,
    force: true,
  });

  // (d) Dangling symlink at CLI registry root (~/.agent-native/mods/apps) must fail closed.
  if (process.platform !== "win32") {
    const danglingAppsLink = join(fakeCliState, "apps");
    symlinkSync(join(root, "does-not-exist-target"), danglingAppsLink);
    const danglingRes = runPruneEnv();
    assert.equal(danglingRes.status, 0, danglingRes.stderr);
    assert.deepEqual(JSON.parse(danglingRes.stdout).pruned, []);
    rmSync(danglingAppsLink);
  }

  // (e) Regular file at ~/.agent-native (ENOTDIR for ~/.agent-native/mods) must fail closed.
  const fileUserHome = join(root, "cli-home-enotdir");
  mkdirSync(fileUserHome, { recursive: true });
  writeFileSync(join(fileUserHome, ".agent-native"), "not-a-dir\n");
  const enotdirRes = runPruneEnv({
    HOME: fileUserHome,
    USERPROFILE: fileUserHome,
  });
  assert.equal(enotdirRes.status, 0, enotdirRes.stderr);
  assert.deepEqual(JSON.parse(enotdirRes.stdout).pruned, []);
  rmSync(fileUserHome, { recursive: true, force: true });

  // Once clean, both copies prune cleanly.
  const cleanAll = runPruneEnv();
  assert.equal(cleanAll.status, 0, cleanAll.stderr);
  assert.deepEqual(
    JSON.parse(cleanAll.stdout).pruned.sort(),
    [addedA.commit, addedB.commit].sort(),
  );
  assert.equal(existsSync(copyA), false);
  assert.equal(existsSync(copyB), false);
  assert.ok(removedA.commit);
});

test("pruneUnusedLaunchCopies supports real Cargo output, protects worktree-private refs, binds gitdir/owner marker inodes, pins retire source parent, and rejects strict registry and active-marker anomalies", (t) => {
  const { root, repo, base, makeMod, call, createLauncherCopy } =
    setupFixture(t);
  const modDir = makeMod("first");
  const added = call(["add", modDir, "--repo", repo]);
  const removed = call(["remove", "first", "--repo", repo]);
  const { common } = rootOf(repo);
  const ownersDir = join(common, "agent-native", "launch-owners");
  const activeDir = join(common, "agent-native", "launch-active");
  const cargoTimestamp = "This file has an mtime of when this was started.";
  const validFpJson =
    JSON.stringify({
      rustc: 123456,
      target: 1,
      profile: 2,
      path: 3,
      deps: [],
      local: [],
    }) + "\n";

  const encodeCargoDepInfo = (files, envs = []) => {
    const chunks = [Buffer.from([0x01, 0x00, 0x00, 0x00, 0xff, 0x01])];
    const pushU32 = (n) => {
      const b = Buffer.alloc(4);
      b.writeUInt32LE(n, 0);
      chunks.push(b);
    };
    const pushBytes = (s) => {
      const b = Buffer.from(s, "utf8");
      pushU32(b.length);
      chunks.push(b);
    };
    pushU32(files.length);
    for (const f of files) {
      chunks.push(Buffer.from([f.type ?? 0]));
      pushBytes(f.path);
      chunks.push(Buffer.from([0]));
    }
    pushU32(envs.length);
    for (const [k, v] of envs) {
      pushBytes(k);
      if (v === undefined) {
        chunks.push(Buffer.from([0]));
      } else {
        chunks.push(Buffer.from([1]));
        pushBytes(v);
      }
    }
    return Buffer.concat(chunks);
  };

  // 1. Representative real Cargo output (48-byte invoked.timestamp, multi-target + # env-dep .d,
  //    uplifted binary hard-link in deps/, 16-hex hash, Cargo 1.90 EncodedDepInfo, build-script
  //    metadata with run-build-script-build-script-build.json sibling, and valid .dSYM bundle)
  //    prunes cleanly; unreported deps/*.so, empty .d rule, bogus dep-info header, missing build-script
  //    JSON sibling, unrelated .d text, non-hash fingerprint, empty timestamp, and bogus .dSYM fail closed.
  const binRel =
    process.platform === "win32"
      ? "target/release/app-bin.exe"
      : "target/release/app-bin";
  const binBase = binRel.split("/").at(-1);
  const upliftedDepBinRel =
    process.platform === "win32"
      ? "target/release/deps/app_bin-fedcba9876543210.exe"
      : "target/release/deps/app_bin-fedcba9876543210";
  const upliftedDepInfoRel = "target/release/deps/app_bin-fedcba9876543210.d";
  const depRlibRel = "target/release/deps/libcore_lib-0123456789abcdef.rlib";
  const depInfoRel = "target/release/deps/libcore_lib-0123456789abcdef.d";

  const runRealCargoFixture = (tamper, expectRecorded) => {
    const prep = prepareLaunchWorktree(repo, added.commit);
    const binPath = join(prep.cwd, binRel);
    const upliftedDepBinPath = join(prep.cwd, upliftedDepBinRel);
    const upliftedDepInfoPath = join(prep.cwd, upliftedDepInfoRel);
    const depRlibPath = join(prep.cwd, depRlibRel);
    const depInfoPath = join(prep.cwd, depInfoRel);
    const binDepPath = binPath + ".d";
    const buildDir = join(
      prep.cwd,
      "target/release/build/app-bin-0123456789abcdef",
    );
    const buildOutDir = join(buildDir, "out");
    const fpDir = join(
      prep.cwd,
      "target/release/.fingerprint/app-bin-0123456789abcdef",
    );
    const dsymContents = join(prep.cwd, binRel + ".dSYM", "Contents");
    const dsymDwarf = join(dsymContents, "Resources", "DWARF", binBase);
    const dsymPlist = join(dsymContents, "Info.plist");

    for (const d of [
      join(binPath, ".."),
      join(depRlibPath, ".."),
      buildOutDir,
      fpDir,
      join(dsymDwarf, ".."),
    ]) {
      mkdirSync(d, { recursive: true });
    }
    writeFileSync(upliftedDepBinPath, "bin\n");
    linkSync(upliftedDepBinPath, binPath);
    writeFileSync(
      upliftedDepInfoPath,
      "app_bin-fedcba9876543210: other.txt\n\nother.txt:\n# env-dep:CARGO_PKG_NAME=app-bin\n",
    );
    writeFileSync(binDepPath, binBase + ": other.txt\n\nother.txt:\n");
    writeFileSync(depRlibPath, "rlib\n");
    writeFileSync(
      depInfoPath,
      "libcore_lib-0123456789abcdef.rlib: other.txt\nlibcore_lib-0123456789abcdef.rmeta: other.txt\n\nother.txt:\n# env-dep:RUSTC_WRAPPER\n",
    );
    writeFileSync(join(buildOutDir, "gen.rs"), "// gen\n");
    writeFileSync(join(buildDir, "invoked.timestamp"), cargoTimestamp);
    writeFileSync(
      join(buildDir, "output"),
      "cargo:rerun-if-changed=build.rs\n",
    );
    writeFileSync(join(buildDir, "root-output"), buildOutDir + "\n");
    writeFileSync(join(fpDir, "bin-app-bin.json"), validFpJson);
    writeFileSync(join(fpDir, "bin-app-bin"), "0123456789abcdef");
    writeFileSync(
      join(fpDir, "dep-bin-app-bin"),
      encodeCargoDepInfo([{ type: 0, path: "other.txt" }], [["FOO", "bar"]]),
    );
    writeFileSync(join(fpDir, "invoked.timestamp"), cargoTimestamp);
    writeFileSync(
      join(fpDir, "run-build-script-build-script-build.json"),
      validFpJson,
    );
    writeFileSync(
      join(fpDir, "output-build-script-build"),
      join(buildDir, "output") + "\n",
    );
    writeFileSync(dsymDwarf, Buffer.from([0xcf, 0xfa, 0xed, 0xfe, 0, 0, 0, 0]));
    writeFileSync(
      dsymPlist,
      '<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict><key>CFBundlePackageType</key><string>dSYM</string></dict></plist>\n',
    );
    tamper?.({
      cwd: prep.cwd,
      binDepPath,
      depRlibPath,
      fpDir,
      buildDir,
      dsymPlist,
    });
    prep.recordArtifacts({
      kind: "cargo",
      reportedFiles: [binPath, depRlibPath],
      buildScriptOutDirs: [buildOutDir],
      reportedTargets: [
        {
          packageName: "app-bin",
          targetName: "app-bin",
          kinds: ["bin"],
          files: [binPath],
        },
        {
          packageName: "core-lib",
          targetName: "core-lib",
          kinds: ["lib"],
          files: [depRlibPath],
        },
      ],
    });
    prep.release();
    const rec = JSON.parse(
      readFileSync(join(ownersDir, added.commit + ".json"), "utf8"),
    );
    const hasManifest = existsSync(
      join(ownersDir, added.commit + "-" + rec.generation + ".artifacts.json"),
    );
    assert.equal(hasManifest, expectRecorded);
    return prep.cwd;
  };

  // Positive real-Cargo control prunes cleanly.
  const okRealCargo = runRealCargoFixture(undefined, true);
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [added.commit],
  );
  assert.equal(existsSync(okRealCargo), false);

  // Negatives: unreported deps/*.so, empty .d rule, bogus dep-info header, missing build-script
  // JSON sibling, unrelated .d text, non-hash fingerprint member, empty timestamp, bogus .dSYM plist.
  const negativeTampers = [
    ({ cwd }) => {
      writeFileSync(
        join(cwd, "target/release/deps/libcore_lib-0123456789abcdef.so"),
        "user secret data\n",
      );
    },
    ({ binDepPath }) => {
      writeFileSync(binDepPath, binBase + ":\n");
    },
    ({ fpDir }) => {
      const bogus = Buffer.alloc(12);
      bogus.writeUInt32LE(2, 0);
      writeFileSync(join(fpDir, "dep-bin-app-bin"), bogus);
    },
    ({ fpDir }) => {
      rmSync(join(fpDir, "run-build-script-build-script-build.json"));
    },
    ({ binDepPath }) => {
      writeFileSync(binDepPath, binBase + ": arbitrary user notes\n");
    },
    // A rule for the dep-info file itself never stands in for the binary's rule.
    ({ binDepPath }) => {
      writeFileSync(binDepPath, binDepPath + ": other.txt\n\nother.txt:\n");
    },
    // A folder counts as a dependency only when the launched commit tracks it.
    ({ binDepPath }) => {
      writeFileSync(binDepPath, binBase + ": other.txt target\n");
    },
    // Only this exact dep-info path counts as its own rule.
    ({ binDepPath }) => {
      writeFileSync(
        binDepPath,
        `/elsewhere/${binBase}.d: other.txt\n\n${binBase}: other.txt\n`,
      );
    },
    ({ fpDir }) => {
      writeFileSync(join(fpDir, "bin-app-bin"), "user note here!\n");
    },
    ({ fpDir }) => {
      writeFileSync(join(fpDir, "invoked.timestamp"), "");
    },
    ({ dsymPlist }) => {
      writeFileSync(dsymPlist, "user notes disguised as plist\n");
    },
  ];
  for (const tamper of negativeTampers) {
    const cwd = runRealCargoFixture(tamper, false);
    assert.deepEqual(
      pruneUnusedLaunchCopies(repo, {
        keepCommit: removed.commit,
        runningProcesses: () => ({ commands: [], cwds: [] }),
      }).pruned,
      [],
    );
    git(repo, "worktree", "remove", "--force", cwd);
  }

  // 2. Linked worktree private ref (refs/worktree/keep-private) protecting added.commit while its
  //    HEAD is on base must preserve added.commit.
  const privateRefLaunch = createLauncherCopy(added.commit);
  const linkedWt = join(root, "linked-private-ref-wt");
  git(repo, "worktree", "add", "--detach", linkedWt, base);
  git(linkedWt, "update-ref", "refs/worktree/keep-private", added.commit);
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(privateRefLaunch), true);
  git(repo, "worktree", "remove", "--force", linkedWt);

  // 3. Replacing original <adminDir>/gitdir OR <adminDir>/agent-native-launch-owner with a distinct
  //    single-link inode containing identical bytes must fail closed.
  const rec = JSON.parse(
    readFileSync(join(ownersDir, added.commit + ".json"), "utf8"),
  );
  const origGitdirPath = join(rec.gitDir, "gitdir");
  const origGitdirBytes = readFileSync(origGitdirPath);
  const savedGitdir = join(root, "saved-orig-gitdir");
  renameSync(origGitdirPath, savedGitdir);
  writeFileSync(origGitdirPath, origGitdirBytes);
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  rmSync(origGitdirPath);
  renameSync(savedGitdir, origGitdirPath);

  const ownerMarkerPath = join(rec.gitDir, "agent-native-launch-owner");
  const ownerMarkerBytes = readFileSync(ownerMarkerPath);
  const savedOwnerMarker = join(root, "saved-owner-marker");
  renameSync(ownerMarkerPath, savedOwnerMarker);
  writeFileSync(ownerMarkerPath, ownerMarkerBytes);
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  rmSync(ownerMarkerPath);
  renameSync(savedOwnerMarker, ownerMarkerPath);

  // 4. Corrupt active markers (non-JSON entry, mismatched filename commit vs payload commit,
  //    and external hard-linked active marker) must all fail closed.
  mkdirSync(activeDir, { recursive: true });
  const nonJsonActive = join(activeDir, "notes.txt");
  writeFileSync(nonJsonActive, "keep\n");
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  rmSync(nonJsonActive);

  const mismatchedActive = join(
    activeDir,
    added.commit + "-999999-00000000-0000-4000-8000-000000000002.json",
  );
  writeFileSync(
    mismatchedActive,
    JSON.stringify({
      schemaVersion: 1,
      commit: base,
      pid: 999999,
      host: hostname(),
      boot: "other-boot",
    }),
  );
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  rmSync(mismatchedActive);

  const validActive = join(
    activeDir,
    base + "-999999-00000000-0000-4000-8000-000000000003.json",
  );
  const activeAlias = join(root, "active-marker-alias.json");
  writeFileSync(
    validActive,
    JSON.stringify({
      schemaVersion: 1,
      commit: base,
      pid: 999999,
      host: hostname(),
      boot: "other-boot",
    }),
  );
  linkSync(validActive, activeAlias);
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  rmSync(activeAlias);
  rmSync(validActive);

  // 5. retireOwnedJsonFile must NOT follow a moved/symlink-substituted ownersRoot during afterStage.
  if (process.platform !== "win32") {
    const retireOwners = join(root, "retire-owners-src");
    const movedOwners = join(root, "retire-owners-moved");
    const retireQRoot = join(root, "retire-q-root");
    const retireSlotName = "slot-1";
    const retireSlot = join(retireQRoot, retireSlotName);
    mkdirSync(retireOwners, { mode: 0o700 });
    mkdirSync(retireQRoot, { mode: 0o700 });
    mkdirSync(retireSlot, { mode: 0o700 });
    writeFileSync(
      join(retireOwners, "target.json"),
      JSON.stringify({ ok: true }) + "\n",
    );
    const slotStat = lstatSync(retireSlot, { bigint: true });
    const retired = retireOwnedJsonFile(
      retireOwners,
      "target.json",
      retireQRoot,
      retireSlotName,
      retireSlot,
      { dev: String(slotStat.dev), ino: String(slotStat.ino) },
      "test",
      (p) => p.ok === true,
      {
        afterStage() {
          renameSync(retireOwners, movedOwners);
          symlinkSync(movedOwners, retireOwners);
        },
      },
    );
    assert.equal(retired, false);
    assert.equal(existsSync(join(movedOwners, "target.json")), true);
  }

  // 6. Strict registry ancestor & Desktop anomaly checks:
  //    dangling ~/.agent-native symlink, invalid projects/<name>, and unexpected file in t3-source.
  const fakeUserHome = join(root, "fake-home-r16");
  const fakeDesktopHome = join(root, "fake-desktop-r16");
  const fakeLauncherRoot = join(
    fakeDesktopHome,
    "userdata",
    "launcher-packages",
  );
  mkdirSync(fakeUserHome, { recursive: true });
  mkdirSync(fakeLauncherRoot, { recursive: true });
  const runPruneEnv = (overrides = {}) =>
    spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `import { pruneUnusedLaunchCopies } from ${JSON.stringify(new URL("../src/apps.ts", import.meta.url).href)};
         const res = pruneUnusedLaunchCopies(${JSON.stringify(repo)}, {
           keepCommit: ${JSON.stringify(removed.commit)},
           runningProcesses: () => ({ commands: [], cwds: [] }),
         });
         console.log(JSON.stringify(res));`,
      ],
      {
        env: {
          ...process.env,
          HOME: fakeUserHome,
          USERPROFILE: fakeUserHome,
          T3CODE_HOME: fakeDesktopHome,
          ...overrides,
        },
        encoding: "utf8",
      },
    );

  if (process.platform !== "win32") {
    const danglingDotAn = join(fakeUserHome, ".agent-native");
    symlinkSync(join(root, "nonexistent-dot-an"), danglingDotAn);
    const res = runPruneEnv();
    assert.equal(res.status, 0, res.stderr);
    assert.deepEqual(JSON.parse(res.stdout).pruned, []);
    rmSync(danglingDotAn);
  }

  mkdirSync(join(fakeLauncherRoot, "projects", "not-a-valid-project"), {
    recursive: true,
  });
  const badProjectRes = runPruneEnv();
  assert.equal(badProjectRes.status, 0, badProjectRes.stderr);
  assert.deepEqual(JSON.parse(badProjectRes.stdout).pruned, []);
  rmSync(join(fakeLauncherRoot, "projects"), { recursive: true, force: true });

  mkdirSync(join(fakeLauncherRoot, "t3-source"), { recursive: true });
  writeFileSync(join(fakeLauncherRoot, "t3-source", "unexpected.txt"), "x\n");
  const badT3Res = runPruneEnv();
  assert.equal(badT3Res.status, 0, badT3Res.stderr);
  assert.deepEqual(JSON.parse(badT3Res.stdout).pruned, []);
  rmSync(join(fakeLauncherRoot, "t3-source"), { recursive: true, force: true });

  // Once clean, prunes cleanly!
  const finalRes = runPruneEnv();
  assert.equal(finalRes.status, 0, finalRes.stderr);
  assert.deepEqual(JSON.parse(finalRes.stdout).pruned, [added.commit]);
  assert.equal(existsSync(privateRefLaunch), false);

  // 7. Forged/replacement artifact manifest authorizing target/notes.txt must fail closed
  //    (both unbound manifest on a tracked-only copy and replacing a bound manifest).
  const forgedPrep = prepareLaunchWorktree(repo, added.commit);
  forgedPrep.release();
  const forgedReceipt = JSON.parse(
    readFileSync(join(ownersDir, added.commit + ".json"), "utf8"),
  );
  assert.equal(forgedReceipt.artifactManifest, null);
  const targetDir = join(forgedPrep.cwd, "target");
  const notesPath = join(targetDir, "notes.txt");
  mkdirSync(targetDir, { recursive: true });
  writeFileSync(notesPath, "precious user notes\n");
  const targetDirStat = lstatSync(targetDir, { bigint: true });
  const notesStat = lstatSync(notesPath, { bigint: true });
  const forgedManifestPath = join(
    ownersDir,
    added.commit + "-" + forgedReceipt.generation + ".artifacts.json",
  );
  writeFileSync(
    forgedManifestPath,
    JSON.stringify({
      schemaVersion: 1,
      kind: "launch-artifacts",
      generation: forgedReceipt.generation,
      commit: added.commit,
      path: forgedPrep.cwd,
      files: {
        "target/notes.txt": [
          String(notesStat.dev),
          String(notesStat.ino),
          String(notesStat.size),
          String(notesStat.mtimeNs),
          "0".repeat(64),
        ],
      },
      symlinks: {},
      dirs: {
        target: [String(targetDirStat.dev), String(targetDirStat.ino)],
      },
    }),
  );
  assert.deepEqual(
    pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned,
    [],
  );
  assert.equal(existsSync(notesPath), true);
  rmSync(forgedManifestPath);
  git(repo, "worktree", "remove", "--force", forgedPrep.cwd);
});

test("an empty build-script folder goes with its launch copy only when Cargo named it and it stays empty", (t) => {
  const { root, repo, makeMod, call } = setupFixture(t);
  const added = call(["add", makeMod("first"), "--repo", repo]);
  const removed = call(["remove", "first", "--repo", repo]);
  const outside = join(root, "outside");
  mkdirSync(outside);
  const run = ({ before, after }, expectPruned) => {
    const prep = prepareLaunchWorktree(repo, added.commit);
    const bin = join(prep.cwd, "target/release/app-bin");
    const unit = join(prep.cwd, "target/release/build/dep/0123456789abcdef");
    const out = join(unit, "out");
    mkdirSync(join(unit, "run"), { recursive: true });
    mkdirSync(out);
    writeFileSync(bin, "bin\n");
    writeFileSync(
      join(unit, "run", "invoked.timestamp"),
      "This file has an mtime of when this was started.",
    );
    before?.(out);
    prep.recordArtifacts({
      kind: "cargo",
      reportedFiles: [bin],
      buildScriptOutDirs: [out],
      reportedTargets: [
        {
          packageName: "app-bin",
          targetName: "app-bin",
          kinds: ["bin"],
          files: [bin],
        },
      ],
    });
    prep.release();
    after?.(out);
    const { pruned } = pruneUnusedLaunchCopies(repo, {
      keepCommit: removed.commit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    });
    assert.deepEqual(pruned, expectPruned ? [added.commit] : []);
    assert.equal(existsSync(bin), !expectPruned);
    return { cwd: prep.cwd, out };
  };
  const keeps = (tamper, check) => {
    const { cwd, out } = run(tamper, false);
    check?.(out);
    git(repo, "worktree", "remove", "--force", cwd);
  };

  // Named by Cargo and still empty.
  assert.equal(existsSync(run({}, true).cwd), false);

  // Empty, but not the folder Cargo named.
  keeps({ before: (out) => mkdirSync(join(out, "..", "extra")) });
  keeps({ before: (out) => mkdirSync(join(out, "nested")) });

  // Gained something after recording.
  keeps(
    { after: (out) => writeFileSync(join(out, "notes.txt"), "mine\n") },
    (out) =>
      assert.equal(readFileSync(join(out, "notes.txt"), "utf8"), "mine\n"),
  );
  keeps({ after: (out) => mkdirSync(join(out, "nested")) });

  // A link or a different folder in its place, before or after recording.
  const link = (out) => {
    renameSync(out, join(outside, "moved"));
    symlinkSync(outside, out);
  };
  for (const tamper of [{ before: link }, { after: link }]) {
    keeps(tamper, (out) => assert.equal(lstatSync(out).isSymbolicLink(), true));
    rmSync(join(outside, "moved"), { recursive: true });
    assert.equal(existsSync(outside), true);
  }
  keeps({
    after: (out) => {
      renameSync(out, join(outside, "moved"));
      mkdirSync(out);
    },
  });

  // A file that lands after the last check stops the plain rmdir.
  const late = join(root, "late", "out");
  mkdirSync(late, { recursive: true });
  const id = (path) => {
    const { dev, ino } = lstatSync(path, { bigint: true });
    return { dev: String(dev), ino: String(ino) };
  };
  const plan = {
    files: [],
    dirs: [
      {
        parentParentDir: root,
        parentName: "late",
        parentDir: join(root, "late"),
        parentIdentity: id(join(root, "late")),
        name: "out",
        dirPath: late,
        dirIdentity: id(late),
      },
    ],
  };
  writeFileSync(join(late, "notes.txt"), "mine\n");
  assert.equal(executeVerifiedDeletionPlan(plan), false);
  assert.equal(readFileSync(join(late, "notes.txt"), "utf8"), "mine\n");
});

test("real unmodified cargo build --release --message-format=json output records and prunes cleanly", () => {
  const cargoCheck = spawnSync("cargo", ["--version"], { encoding: "utf8" });
  if (cargoCheck.status !== 0) return;

  const root = realpathSync(mkdtempSync(join(tmpdir(), "an-real-cargo-")));
  const repo = join(root, "repo");
  mkdirSync(join(repo, "src"), { recursive: true });
  writeFileSync(
    join(repo, "Cargo.toml"),
    `[workspace]\n\n[package]\nname = "demo-app"\nversion = "0.1.0"\nedition = "2021"\n\n[dependencies]\nliblocal = { path = "liblocal" }\n`,
  );
  // A lib-prefixed dependency whose build script watches a folder and writes nothing.
  mkdirSync(join(repo, "liblocal", "src"), { recursive: true });
  mkdirSync(join(repo, "liblocal", "locales"));
  writeFileSync(join(repo, "liblocal", "locales", "en.txt"), "ok\n");
  writeFileSync(
    join(repo, "liblocal", "Cargo.toml"),
    `[package]\nname = "liblocal"\nversion = "0.1.0"\nedition = "2021"\n`,
  );
  writeFileSync(
    join(repo, "liblocal", "build.rs"),
    `fn main() { println!("cargo:rerun-if-changed=locales"); }\n`,
  );
  writeFileSync(
    join(repo, "liblocal", "src", "lib.rs"),
    `pub fn mark() -> char { '!' }\n`,
  );
  writeFileSync(
    join(repo, "build.rs"),
    `use std::{env, fs, path::Path};\nfn main() {\n  println!("cargo:rerun-if-changed=build.rs");\n  let out = env::var("OUT_DIR").unwrap();\n  fs::write(Path::new(&out).join("gen.rs"), "pub const MSG: &str = \\"ok\\";\\n").unwrap();\n}\n`,
  );
  writeFileSync(
    join(repo, "src", "lib.rs"),
    `include!(concat!(env!("OUT_DIR"), "/gen.rs"));\npub fn greeting() -> &'static str { MSG }\n`,
  );
  writeFileSync(
    join(repo, "src", "main.rs"),
    `fn main() { println!("{}{}", demo_app::greeting(), liblocal::mark()); }\n`,
  );
  const lockRes = spawnSync("cargo", ["generate-lockfile", "--offline"], {
    cwd: repo,
    encoding: "utf8",
  });
  assert.equal(lockRes.status, 0, lockRes.stderr);
  git(repo, "init");
  git(repo, "config", "user.name", "Test");
  git(repo, "config", "user.email", "test@example.com");
  git(repo, "add", ".");
  git(repo, "commit", "-m", "initial cargo crate");
  const commit = git(repo, "rev-parse", "HEAD");
  writeFileSync(join(repo, "README.md"), "next commit\n");
  git(repo, "add", "README.md");
  git(repo, "commit", "-m", "advance head");
  const keepCommit = git(repo, "rev-parse", "HEAD");

  const { common } = rootOf(repo);
  const ownersDir = join(common, "agent-native", "launch-owners");
  const prep = prepareLaunchWorktree(repo, commit);
  const build = spawnSync(
    "cargo",
    ["build", "--release", "--message-format=json-render-diagnostics"],
    {
      cwd: prep.cwd,
      env: { ...process.env, CARGO_TARGET_DIR: join(prep.cwd, "target") },
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    },
  );
  assert.equal(build.status, 0, build.stderr);
  const parsed = parseCargoBuildMessages(build.stdout, "demo-app");
  assert.ok(parsed.executable);
  assert.ok(parsed.reportedFiles.length > 0);
  assert.ok(parsed.buildScriptOutDirs.length > 0);
  prep.recordArtifacts({
    kind: "cargo",
    reportedFiles: parsed.reportedFiles,
    buildScriptOutDirs: parsed.buildScriptOutDirs,
    reportedTargets: parsed.reportedTargets,
  });
  prep.release();

  const receipt = JSON.parse(
    readFileSync(join(ownersDir, commit + ".json"), "utf8"),
  );
  if (
    !Array.isArray(receipt.artifactManifest) ||
    receipt.artifactManifest.length !== 3
  ) {
    const walkTarget = (dir, prefix = "") => {
      const out = [];
      for (const name of readdirSync(dir)) {
        const rel = prefix ? prefix + "/" + name : name;
        const full = join(dir, name);
        if (lstatSync(full).isDirectory()) out.push(...walkTarget(full, rel));
        else out.push(rel);
      }
      return out;
    };
    assert.fail(
      "Expected real Cargo output to be recorded and bound in launch owner receipt. Files: " +
        JSON.stringify(walkTarget(join(prep.cwd, "target"), "target")) +
        " parsed=" +
        JSON.stringify(parsed),
    );
  }
  const adminMarker = JSON.parse(
    readFileSync(join(receipt.gitDir, "agent-native-launch-owner"), "utf8"),
  );
  assert.deepEqual(adminMarker.artifactManifest, receipt.artifactManifest);

  const prune = () =>
    pruneUnusedLaunchCopies(repo, {
      keepCommit,
      runningProcesses: () => ({ commands: [], cwds: [] }),
    }).pruned;
  const emptyOutDir = parsed.buildScriptOutDirs.find(
    (dir) => readdirSync(dir).length === 0,
  );
  assert.ok(emptyOutDir);
  const stray = join(emptyOutDir, "notes.txt");
  writeFileSync(stray, "mine\n");
  assert.deepEqual(prune(), []);
  assert.equal(readFileSync(stray, "utf8"), "mine\n");
  assert.equal(existsSync(parsed.executable), true);
  rmSync(stray);
  assert.deepEqual(prune(), [commit]);
  assert.equal(existsSync(prep.cwd), false);
});
