// The only installer is the public npm command, run outside the checkout.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import {
  appendFileSync,
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  statfsSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { guarded } from "./guarded.mjs";
import { rawHostBlocked } from "./raw-host.mjs";
import { base, bundled, canvas, commands, live, stack } from "./proof.mjs";
import { trustOnly } from "./trust.mjs";

const [, , phase, version] = process.argv;
const spec = "an-mod@" + version;
const home = homedir();
const tmp = process.env.RUNNER_TEMP;
const root = join(home, ".agent-native/apps/vscode");
const profile = join(root, ".git/agent-native/vscode");
const extension = join(profile, "extensions/local.workbench-check-1.0.0");
const state = join(extension, "state.json");
const buildLog = join(profile, "home/an-mod-build.log");
const windowTool = join(tmp, "window");
const keychain = join(tmp, phase + "-keychain.txt");
const handoff = join(tmp, "installed.json");
const run = (cmd, ...args) =>
  execFileSync(cmd, args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
const read = (path) => readFileSync(path, "utf8").trim();
const json = (path) => JSON.parse(read(path));
const free = () => {
  const disk = statfsSync(home);
  return disk.bavail * disk.bsize;
};
const gib = (n) => Number((n / 1024 ** 3).toFixed(3));
function report(record) {
  const line = JSON.stringify(record);
  console.log(line);
  appendFileSync(join(tmp, "evidence/steps.jsonl"), line + "\n");
}

let current = "START";
async function step(name, task) {
  current = name;
  const start = Date.now(),
    before = free();
  let low = before;
  const poll = setInterval(() => {
    low = Math.min(low, free());
  }, 500);
  try {
    return await task();
  } finally {
    clearInterval(poll);
    const after = free();
    report({
      step: name,
      seconds: (Date.now() - start) / 1000,
      peakGiB: gib(before - Math.min(low, after)),
      deltaGiB: gib(before - after),
      freeGiB: gib(after),
    });
  }
}

function installProbe(folder) {
  trustOnly(join(profile, "shared"), folder);
  mkdirSync(extension, { recursive: true });
  const user = join(profile, "data/User");
  mkdirSync(user, { recursive: true });
  writeFileSync(
    join(user, "settings.json"),
    JSON.stringify({
      "files.autoSave": "off",
      "window.restoreWindows": "none",
      "workbench.startupEditor": "none",
      "workbench.tips.enabled": false,
      "workbench.editor.enablePreview": false,
      "extensions.autoCheckUpdates": false,
      "extensions.autoUpdate": false,
      "telemetry.telemetryLevel": "off",
      "typescript.disableAutomaticTypeAcquisition": true,
      "editor.minimap.enabled": false,
      "editor.fontSize": 18,
      "editor.hover.enabled": false,
      "chat.disableAIFeatures": true,
    }),
  );
  copyFileSync(
    join(import.meta.dirname, "probe.cjs"),
    join(extension, "probe.cjs"),
  );
  writeFileSync(
    join(extension, "package.json"),
    JSON.stringify({
      name: "workbench-check",
      publisher: "local",
      version: "1.0.0",
      engines: { vscode: "^1.100.0" },
      activationEvents: ["onStartupFinished"],
      main: "./probe.cjs",
      capabilities: { untrustedWorkspaces: { supported: true } },
    }),
  );
}

async function checked(program, args, cwd = tmp) {
  const result = await guarded(program, args, { cwd, buildLog });
  if (result.refused) {
    current =
      result.cleanup === "gone"
        ? "DOWNLOAD_REFUSED"
        : "DOWNLOAD_REFUSED_CLEANUP_UNCERTAIN";
    try {
      report({ code: "STOPPED_BECAUSE", ...result.why });
    } catch {
      // The stop and its cleanup result are reported below either way.
    }
    throw Error();
  }
  assert.equal(result.status, 0);
  return result;
}
async function inspectPackage() {
  const { output } = await checked("npx", [
    "--yes",
    "--package=" + spec,
    "-c",
    "command -v an-mod",
  ]);
  const wrapper = realpathSync(output.trim());
  const dist = dirname(createRequire(wrapper).resolve("@agent-native/mod/cli"));
  for (const [dir, name] of [
    [dirname(wrapper), "an-mod"],
    [dirname(dist), "@agent-native/mod"],
  ]) {
    const pkg = json(join(dir, "package.json"));
    assert.equal(pkg.name, name);
    assert.equal(pkg.version, version);
  }
  bundled(dist);
  report({ code: "BUNDLED", version });
}

const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    if (error.code !== "ESRCH") throw error;
    return false;
  }
};
async function quit(pid) {
  run(windowTool, "quit", String(pid));
  for (let i = 0; i < 60 && alive(pid); i++) await delay(500);
  assert(!alive(pid));
}
const cli = (...args) => checked("npx", ["--yes", spec, ...args, "--json"]);
let active;
async function open(name, ids, folder) {
  assert(free() >= 12 * 1024 ** 3);
  rmSync(state, { force: true });
  // The CLI must create its own profile. Add the observer while the first build is running.
  let probeFailed = false;
  const timer =
    folder &&
    setInterval(() => {
      if (existsSync(join(profile, "shared"))) {
        clearInterval(timer);
        try {
          installProbe(folder);
        } catch {
          probeFailed = true;
        }
      }
    }, 200);
  const mod = ids.at(-1);
  let result;
  try {
    result = await step(name, () =>
      mod ? cli("vscode", mod) : cli("open", "vscode"),
    );
  } finally {
    clearInterval(timer);
  }
  const app = JSON.parse(result.output);
  const { pid, cwd, launch, commit } = app;
  assert(Number.isInteger(pid) && pid > 1);
  active = pid;
  current = name + "_WINDOW";
  assert(!probeFailed);
  assert.equal(app.state, "started");
  if (mod) {
    assert.equal(app.root, root);
    assert.equal(app.mod, mod);
  }
  assert.match(commit, /^[a-f0-9]{40}$/);
  assert.equal(cwd, join(root, ".git/agent-native/launch", commit));
  assert.equal(
    launch[0],
    join(cwd, ".build/electron/My Code.app/Contents/MacOS/My Code"),
  );
  assert(
    !launch.some((arg) =>
      /^--(password-store|use-mock-keychain|disable-workspace-trust)/.test(arg),
    ),
  );
  assert.equal(run("git", "-C", cwd, "rev-parse", "HEAD"), commit);
  stack(json(join(cwd, ".agent-native/mods.lock.json")), ids);
  if (mod === live) {
    assert(
      result.errors.includes(
        "node '" + join(cwd, "scripts/live-component.mjs") + "'",
      ),
    );
  }
  if (!mod) {
    assert.equal(json(join(root, ".git/agent-native/base.json")).base, base);
    assert.equal(
      run(
        "git",
        "-C",
        root,
        "diff",
        "--name-only",
        base,
        commit,
        "--",
        ".",
        ":(exclude).agent-native/mods.lock.json",
      ),
      "",
    );
  }
  await step(current, async () => {
    for (let i = 0; i < 90 && !existsSync(state); i++) {
      assert(alive(pid));
      await delay(1000);
    }
    commands(json(state), ids);
    assert.match(run(windowTool, "windows", String(pid)), /^\d+$/);
    await quit(pid);
    active = undefined;
  });
  return { cwd, launch, commit };
}

// Reclaim only an already closed detached build, never the managed checkout or its receipts.
function reclaim({ cwd, commit }) {
  assert.match(commit, /^[a-f0-9]{40}$/);
  assert.equal(cwd, join(root, ".git/agent-native/launch", commit));
  run("git", "-C", root, "worktree", "remove", "--force", cwd);
}
async function install() {
  assert(!existsSync(root) && !existsSync(join(home, ".agent-native/mods")));
  await step("PACKAGE", inspectPackage);
  run("git", "config", "--global", "user.name", "Fixture");
  run("git", "config", "--global", "user.email", "fixture");
  const folder = join(mkdtempSync("/private/tmp/mc-"), "harbor");
  cpSync(join(import.meta.dirname, "sample"), folder, { recursive: true });
  await step("PROJECT", () =>
    checked("npm", ["ci", "--ignore-scripts"], folder),
  );
  const first = await open("CANVAS", [canvas], folder);
  await step("RECLAIM_CANVAS", () => reclaim(first));
  const both = await open("BOTH", [canvas, live]);
  assert.notEqual(first.commit, both.commit);
  writeFileSync(handoff, JSON.stringify({ ...both, folder }));
}
async function remove() {
  const both = json(handoff);
  const result = await step("REMOVE", () =>
    cli("remove", live, canvas, "--repo", "vscode"),
  );
  const removed = JSON.parse(result.output);
  assert.equal(removed.root, root);
  stack(removed, []);
  await step("RECLAIM_BOTH", () => reclaim(both));
  const stock = await open("OPEN_WITHOUT_MODS", []);
  assert.equal(stock.commit, removed.commit);
  assert.notEqual(stock.commit, both.commit);
}

let watcher;
let passed = false;
try {
  assert.equal(process.env.GITHUB_ACTIONS, "true");
  assert.equal(process.env.RUNNER_ENVIRONMENT, "github-hosted");
  assert.equal(process.env.AN_MOD_TEST_PROFILE, undefined);
  assert.equal(process.platform, "darwin");
  assert.equal(process.arch, "arm64");
  assert.equal(process.versions.node, "24.22.3");
  assert.match(version, /^\d+\.\d+\.\d+(-nightly-\d+)?$/);
  assert(["install", "remove"].includes(phase));
  await rawHostBlocked();
  if (phase === "install")
    run("swiftc", join(import.meta.dirname, "window.swift"), "-o", windowTool);
  watcher = spawn(windowTool, ["watch", keychain], { stdio: "ignore" });
  await (phase === "install" ? install() : remove());
  await step("STILL_BLOCKED", () => rawHostBlocked());
  current = "KEYCHAIN";
  assert.equal(watcher.exitCode, null);
  assert.equal(watcher.signalCode, null);
  assert.match(read(keychain), /^No keychain dialog observed/);
  report({ code: phase === "install" ? "INSTALLED" : "PASS" });
  passed = true;
} catch (error) {
  const line = /check\.mjs:(\d+)/.exec(error?.stack ?? "")?.[1];
  report({ code: "FAIL", step: current, line: Number(line ?? 0) });
} finally {
  if (active && alive(active)) {
    try {
      await quit(active);
    } catch {
      report({ code: "APP_STILL_OPEN" });
    }
  }
  if (watcher && watcher.exitCode === null && !watcher.signalCode) {
    const stopped = once(watcher, "exit");
    watcher.kill();
    await stopped;
  }
}
process.exitCode = passed ? 0 : 1;
