// One advertised command per Mac: the public npm command from the mod's page, run outside the checkout.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  appendFileSync,
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statfsSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { guarded } from "./guarded.mjs";
import {
  base,
  bundled,
  canvas,
  commands,
  live,
  published,
  stack,
} from "./proof.mjs";
import { rawHostBlocked } from "./raw-host.mjs";
import { trustOnly } from "./trust.mjs";
import { dropWatch, endWatch, startWatch, watching } from "./watch.mjs";

const [, , phase, version, mod] = process.argv;
const spec = "an-mod@latest"; // As on the page. whatRan() proves after every call which version that was.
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
// npx looks up "latest" again on every call and always runs what it keeps in the one folder for "an-mod@latest". Nothing
// else calls npx here, so right after a call that folder holds exactly what ran.
let kept;
function whatRan(command) {
  const step = current;
  current = step + "_VERSION";
  assert(kept);
  const found = readdirSync(dirname(kept)).filter((name) =>
    existsSync(join(dirname(kept), name, "node_modules/an-mod")),
  );
  assert.deepEqual(found, [basename(kept)]);
  const modules = join(kept, "node_modules");
  for (const name of ["an-mod", "@agent-native/mod"]) {
    const pkg = json(join(modules, name, "package.json"));
    assert.equal(pkg.name, name);
    assert.equal(pkg.version, version);
  }
  published(modules, version);
  bundled(join(modules, "@agent-native/mod/dist"));
  report({ code: "RAN", command, version });
  current = step;
}
async function inspectPackage() {
  // A copy in this folder or a global one would be used instead of npx's own.
  for (const modules of [join(tmp, "node_modules"), run("npm", "root", "-g")])
    assert(!existsSync(join(modules, "an-mod")));
  const { output } = await checked("npx", [
    "--yes",
    "--package=" + spec,
    "-c",
    "command -v an-mod",
  ]);
  const wrapper = realpathSync(output.trim());
  const end = wrapper.lastIndexOf("/node_modules/an-mod/");
  assert(end > 0);
  kept = wrapper.slice(0, end);
  assert.equal(basename(dirname(kept)), "_npx");
  assert.equal(
    dirname(createRequire(wrapper).resolve("@agent-native/mod/cli")),
    join(kept, "node_modules/@agent-native/mod/dist"),
  );
  whatRan("lookup");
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
async function cli(...args) {
  const result = await checked("npx", ["--yes", spec, ...args, "--json"]);
  whatRan(args[0] === "vscode" ? "install" : args[0]);
  return result;
}
let active;
// Every file is the one from Microsoft's commit, apart from the CLI's own list of mods.
function isStock(commit) {
  assert.match(commit, /^[a-f0-9]{40}$/);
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

// ids: the mod that the command installs, or none for the app after the removal.
async function open(name, ids, folder) {
  const added = ids[0];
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
  let result;
  try {
    result = await step(name, () =>
      added ? cli("vscode", added) : cli("open", "vscode"),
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
  if (added) {
    assert.equal(app.root, root);
    assert.equal(app.mod, added);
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
  if (added === live) {
    assert(
      result.errors.includes(
        "node '" + join(cwd, "scripts/live-component.mjs") + "'",
      ),
    );
  }
  if (!added) isStock(commit);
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
  const app = await open("INSTALL", [mod], folder);
  writeFileSync(handoff, JSON.stringify({ ...app, folder, mod, kept }));
}
async function remove() {
  const app = json(handoff);
  assert.equal(app.mod, mod);
  kept = app.kept;
  const result = await step("REMOVE", () =>
    cli("remove", mod, "--repo", "vscode"),
  );
  const removed = JSON.parse(result.output);
  assert.equal(removed.root, root);
  stack(removed, []);
  assert.notEqual(removed.commit, app.commit);
  isStock(removed.commit);
  // Said before the app is built again, so that a stop there doesn't hide it.
  report({ code: "REMOVED_SOURCE_IS_STOCK" });
  await step("RECLAIM", () => reclaim(app));
  const stock = await open("REOPEN_WITHOUT_MOD", []);
  assert.equal(stock.commit, removed.commit);
}

// Nothing of the app or its build may still run. The next Mac starts only after this.
async function gone() {
  for (let i = 0; i < 30; i++) {
    if (!run("/bin/ps", "-axo", "command=").includes(root)) return;
    await delay(500);
  }
  throw Error();
}

let watch;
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
  assert([canvas, live].includes(mod));
  await rawHostBlocked();
  if (phase === "install")
    run("swiftc", join(import.meta.dirname, "window.swift"), "-o", windowTool);
  watch = startWatch(windowTool, keychain);
  await (phase === "install" ? install() : remove());
  await step("STILL_BLOCKED", () => rawHostBlocked());
  current = "KEYCHAIN";
  watching(watch);
  if (phase === "remove") await step("CLEANUP", gone);
  current = "KEYCHAIN_END";
  await endWatch(watch);
  if (phase === "remove")
    appendFileSync(process.env.GITHUB_OUTPUT, "clean=true\n");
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
  dropWatch(watch);
}
process.exitCode = passed ? 0 : 1;
