// Installs Agent Workbench with the real command on a clean GitHub Mac, uses it, reopens it, and removes it.
// The public log only gets fixed step names, numbers and codes. Command output stays on the runner.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import {
  appendFileSync,
  closeSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  rmSync,
  statfsSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { guarded } from "./guarded.mjs";
import { rawHostBlocked } from "./raw-host.mjs";

const mod = "vscode-agent-workbench";
assert.equal(process.env.GITHUB_ACTIONS, "true");
assert.equal(process.env.AN_MOD_TEST_PROFILE, undefined);
assert.equal(process.platform, "darwin");
assert.equal(process.arch, "arm64");
const home = homedir();
const tmp = process.env.RUNNER_TEMP;
const out = join(tmp, "evidence");
const tools = join(tmp, "tools");
const pkg = resolve("packages/mods");
const cli = join(pkg, "dist/cli.js");
const root = join(home, ".agent-native/apps/vscode");
const profile = join(root, ".git/agent-native/vscode");
const extension = join(profile, "extensions/local.workbench-check-1.0.0");
const buildLog = join(profile, "home/an-mod-build.log");
const windowTool = join(tmp, "window");
const keychain = join(out, "keychain.txt");
const log = openSync(join(tmp, "private.log"), "a");
/** The patch in this checkout. BUNDLED_FILES proves that the command brings exactly this one. */
const patch = createHash("sha256")
  .update(readFileSync(resolve("mods/vscode", mod, "changes.patch")))
  .digest("hex");
const quiet = { stdio: ["ignore", log, log] };
const run = (cmd, ...args) =>
  execFileSync(cmd, args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", log],
  }).trim();
const read = (path) => readFileSync(path, "utf8").trim();
const json = (path) => JSON.parse(read(path));
const freeGiB = () => {
  const disk = statfsSync(home);
  return Number(((disk.bavail * disk.bsize) / 1024 ** 3).toFixed(1));
};
const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

let current = "START";
async function step(name, task) {
  current = name;
  const start = Date.now();
  const result = await task();
  const record = {
    step: name,
    seconds: Math.round((Date.now() - start) / 1000),
    freeGiB: freeGiB(),
  };
  console.log(JSON.stringify(record));
  appendFileSync(join(out, "steps.jsonl"), JSON.stringify(record) + "\n");
  return result;
}

function installProbe() {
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
      "telemetry.telemetryLevel": "off",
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

async function invoke(args, first = false) {
  for (const name of ["active", "state.json"])
    rmSync(join(extension, name), { force: true });
  // The real command creates the managed checkout. Add the probe as soon as its profile exists.
  const probe = first
    ? setInterval(() => {
        if (existsSync(join(profile, "home"))) {
          clearInterval(probe);
          installProbe();
        }
      }, 200)
    : undefined;
  try {
    const result = await guarded(process.execPath, [cli, ...args, "--json"], {
      cwd: tmp,
      buildLog,
      onError: (chunk) => appendFileSync(log, chunk),
    });
    appendFileSync(log, result.output);
    // Everything after this needs another build or counts as a pass, so a refusal ends the run here.
    if (result.refused)
      current =
        result.cleanup === "gone"
          ? "DOWNLOAD_REFUSED"
          : "DOWNLOAD_REFUSED_CLEANUP_UNCERTAIN";
    assert(!result.refused);
    assert.equal(result.status, 0);
    return JSON.parse(result.output);
  } finally {
    clearInterval(probe);
  }
}

const windows = (pid) =>
  run(windowTool, "windows", String(pid)).split("\n").filter(Boolean);
function picture(id, name) {
  const shot = join(out, name + ".png");
  run("screencapture", "-x", "-o", "-l", id, shot);
  assert(statSync(shot).size > 0);
}
/** The chat pane must be in the window's picture. Returns its width. */
function chatPane(name) {
  const width = Number(run(windowTool, "pane", join(out, name + ".png")));
  const record = { code: "CHAT_PANE", name, width };
  console.log(JSON.stringify(record));
  appendFileSync(join(out, "panes.jsonl"), JSON.stringify(record) + "\n");
  assert(width >= 200 && width <= 400);
  return width;
}
async function opened(app, name) {
  const { pid, cwd, launch } = app;
  assert.equal(app.state, "started");
  assert(Number.isInteger(pid) && pid > 1);
  assert.equal(
    launch[0],
    join(cwd, ".build/electron/My Code.app/Contents/MacOS/My Code"),
  );
  assert(
    !launch.some((arg) => /^--(password-store|use-mock-keychain)/.test(arg)),
  );
  for (let i = 0; i < 90 && !existsSync(join(extension, "state.json")); i++) {
    assert(alive(pid));
    await delay(1000);
  }
  await delay(5000);
  assert(alive(pid));
  picture(windows(pid)[0], name);
  return json(join(extension, "state.json"));
}
async function quit(pid) {
  run(windowTool, "quit", String(pid));
  for (let i = 0; i < 60 && alive(pid); i++) await delay(500);
  assert(!alive(pid));
}

async function use(pid) {
  const before = windows(pid);
  writeFileSync(join(extension, "start"), "");
  async function wait(name) {
    for (let i = 0; i < 600; i++) {
      assert(alive(pid));
      assert(!existsSync(join(extension, "failed")), "probe failed");
      if (existsSync(join(extension, name))) return;
      await delay(100);
    }
    assert.fail("timed out");
  }
  for (const name of [
    "01-look-on",
    "02-edited-and-saved",
    "03-look-off",
    "04-look-on-again",
    "05-agents-window",
  ]) {
    current = "USE_" + name.toUpperCase();
    await wait(name + ".ready");
    let id = windows(pid)[0];
    if (name === "05-agents-window") {
      for (let i = 0; i < 60; i++) {
        id = windows(pid).find((other) => !before.includes(other));
        if (id) break;
        await delay(500);
      }
      assert(id, "no second window");
      await delay(10000);
    }
    picture(id, name);
    const result = json(join(extension, name + ".ready"));
    console.log(JSON.stringify(result));
    appendFileSync(join(out, "use.jsonl"), JSON.stringify(result) + "\n");
    writeFileSync(join(extension, name + ".captured"), "");
  }
  await wait("complete");
}

const modded = {
  look: true,
  minimap: false,
  activityBar: "hidden",
  command: true,
};
let active;
let watcher;
let passed = false;
console.log(JSON.stringify({ code: "PATCH", patch }));
try {
  assert(!existsSync(root));
  await step("CLI_BUILD", () => {
    // Only the compiler and Node declarations from this branch's lockfile are needed.
    // guard:allow-bare-pnpm - this temporary check only runs on macOS
    execFileSync(
      "npm",
      [
        "install",
        "--prefix",
        tools,
        "--ignore-scripts",
        "--no-audit",
        "--no-fund",
        "@typescript/typescript6@6.0.2",
        "@types/node@25.9.3",
      ],
      quiet,
    );
    execFileSync(
      join(tools, "node_modules/.bin/tsc6"),
      ["--typeRoots", join(tools, "node_modules/@types")],
      { cwd: pkg, ...quiet },
    );
    execFileSync(process.execPath, ["scripts/snapshot.ts"], {
      cwd: pkg,
      ...quiet,
    });
  });
  // The command downloads a package file only when its bundled copy is missing. Both must be here and exact.
  await step("BUNDLED_FILES", async () => {
    assert(!existsSync(join(home, ".agent-native/mods")));
    const { source } = json(join(pkg, "dist/catalog.json")).mods.find(
      (m) => m.id === mod,
    );
    for (const [name, digest] of [
      ["mod.json", source.manifest],
      ["changes.patch", source.patch],
    ]) {
      const bundled = readFileSync(join(pkg, "dist/objects", digest));
      assert.equal(createHash("sha256").update(bundled).digest("hex"), digest);
      assert(bundled.equals(readFileSync(resolve("mods/vscode", mod, name))));
    }
    await rawHostBlocked();
  });
  run("git", "config", "--global", "user.name", "Local Fixture");
  run("git", "config", "--global", "user.email", "fixture");
  run("swiftc", join(import.meta.dirname, "window.swift"), "-o", windowTool);
  assert(freeGiB() >= 12);
  watcher = spawn(windowTool, ["watch", keychain], quiet);

  const freeBefore = freeGiB();
  active = await step("INSTALL", () => invoke(["vscode", mod], true));
  const usedGiB = Number((freeBefore - freeGiB()).toFixed(1));
  const first = active;
  assert.equal(first.root, root);
  assert.equal(first.mod, mod);
  run(
    "git",
    "-C",
    first.cwd,
    "apply",
    "--reverse",
    "--check",
    resolve("mods/vscode", mod, "changes.patch"),
  );
  const binary = first.launch[0];
  const built = join(profile, "built", first.commit);
  const stamps = () => [
    statSync(binary).mtimeMs,
    statSync(built).mtimeMs,
    statSync(buildLog).size,
  ];
  const before = stamps();
  assert.deepEqual(
    await step("FIRST_OPEN", () => opened(first, "00-first-open")),
    modded,
  );
  const [mainWindow] = windows(first.pid);
  chatPane("00-first-open");
  await step("USE", () => use(first.pid));
  const width = await step("BEFORE_QUIT", () => {
    picture(mainWindow, "06-before-quit");
    return chatPane("06-before-quit");
  });
  await step("QUIT", () => quit(first.pid));
  active = undefined;

  active = await step("REOPEN", () => invoke(["open", "vscode"]));
  assert.equal(active.cwd, first.cwd);
  assert.deepEqual(
    await step("REOPENED", () => opened(active, "07-reopened")),
    modded,
  );
  // The same profile. VS Code opens an empty window here, because its settings restore none.
  assert.equal(chatPane("07-reopened"), width);
  assert.deepEqual(stamps(), before, "reopening rebuilt the app");
  await step("QUIT_REOPENED", () => quit(active.pid));
  active = undefined;

  await step("REMOVE", () => invoke(["remove", mod, "--repo", "vscode"]));
  // Room for the second build. The CLI checkout, its state and the profile stay.
  assert.match(first.commit, /^[a-f0-9]{40}$/);
  assert.equal(first.cwd, join(root, ".git/agent-native/launch", first.commit));
  run("git", "-C", root, "worktree", "remove", "--force", first.cwd);
  assert(freeGiB() >= 12);
  active = await step("OPEN_WITHOUT_MOD", () => invoke(["open", "vscode"]));
  assert.notEqual(active.commit, first.commit);
  const { base } = json(join(root, ".git/agent-native/base.json"));
  assert.equal(
    run(
      "git",
      "-C",
      root,
      "diff",
      "--name-only",
      base,
      active.commit,
      "--",
      "src",
      "extensions",
      "scripts",
    ),
    "",
  );
  const stock = await step("OPENED_WITHOUT_MOD", () =>
    opened(active, "08-removed"),
  );
  assert.equal(stock.look, null);
  assert.equal(stock.minimap, true);
  assert.notEqual(stock.activityBar, "hidden");
  assert.equal(stock.command, false);
  await step("QUIT_WITHOUT_MOD", () => quit(active.pid));
  active = undefined;
  await step("STILL_BLOCKED", () => rawHostBlocked());
  current = "KEYCHAIN";
  assert.equal(watcher.exitCode, null);
  assert.match(read(keychain), /^No keychain dialog observed/);
  writeFileSync(join(out, "result.json"), JSON.stringify({ patch, usedGiB }) + "\n");
  console.log(JSON.stringify({ code: "PASS", patch, usedGiB }));
  passed = true;
} catch (error) {
  const line = /check\.mjs:(\d+)/.exec(error?.stack ?? "")?.[1];
  console.log(
    JSON.stringify({ code: "FAIL", step: current, line: Number(line ?? 0) }),
  );
} finally {
  if (active?.pid && alive(active.pid)) {
    try {
      await quit(active.pid);
    } catch {
      console.log(JSON.stringify({ code: "APP_STILL_OPEN" }));
    }
  }
  if (watcher && watcher.exitCode === null) {
    const stopped = once(watcher, "exit");
    watcher.kill();
    await stopped;
  }
  closeSync(log);
}
process.exitCode = passed ? 0 : 1;
