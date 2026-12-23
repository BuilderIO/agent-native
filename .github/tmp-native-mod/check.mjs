import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import {
  appendFileSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statfsSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const mod = process.argv[2];
const commands = {
  "vscode-canvas": "workbench.action.toggleEditorCanvas",
};
assert(Object.hasOwn(commands, mod));
assert.equal(process.env.GITHUB_ACTIONS, "true");
assert.equal(process.env.AN_MOD_TEST_PROFILE, undefined);
assert.equal(process.platform, "darwin");
assert.equal(process.arch, "arm64");
const home = homedir();
assert.equal(home, process.env.HOME);
const tmp = process.env.RUNNER_TEMP;
const out = join(tmp, "evidence");
const tools = join(tmp, "tools");
const pkg = resolve("packages/mods");
const cli = join(pkg, "dist/cli.js");
const root = join(home, ".agent-native/apps/vscode");
const profile = join(root, ".git/agent-native/vscode");
const extension = join(profile, "extensions/local.shell-check-1.0.0");
const log = join(profile, "home/an-mod-build.log");
const windowTool = join(tmp, "window");
const run = (cmd, ...args) =>
  execFileSync(cmd, args, { encoding: "utf8" }).trim();
const read = (file) => readFileSync(file, "utf8").trim();
const free = () => {
  const disk = statfsSync(home);
  return disk.bavail * disk.bsize;
};
const gib = (n) => Number((n / 1024 ** 3).toFixed(3));
const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
function requireSpace() {
  console.log("Free GiB", gib(free()));
  assert(
    free() >= 12 * 1024 ** 3,
    "Less than 12 GiB free. Stopping before the VS Code build.",
  );
}

async function step(name, task) {
  const start = Date.now(),
    before = free();
  let low = before;
  const poll = setInterval(() => {
    low = Math.min(low, free());
  }, 500);
  console.log("Starting", name);
  try {
    return await task();
  } finally {
    clearInterval(poll);
    const after = free();
    const record = {
      name,
      seconds: (Date.now() - start) / 1000,
      peakGiB: gib(before - Math.min(low, after)),
      deltaGiB: gib(before - after),
      freeGiB: gib(after),
    };
    console.log(record);
    appendFileSync(join(out, "steps.jsonl"), JSON.stringify(record) + "\n");
  }
}

async function checkEdits(pid) {
  async function waitFor(name) {
    for (let i = 0; i < 450; i++) {
      assert(alive(pid), "Editor closed during " + name);
      if (existsSync(join(extension, "failed"))) {
        throw Error(
          "Canvas edit check failed: " + read(join(extension, "failed")),
        );
      }
      if (existsSync(join(extension, name))) return;
      await delay(100);
    }
    throw Error("Timed out waiting for " + name);
  }
  writeFileSync(join(extension, "start"), "");
  for (const name of [
    "01-tabs",
    "02-unsaved-tab",
    "03-unsaved-card",
    "04-undo-card",
    "05-returned-tabs",
  ]) {
    await waitFor(name + ".ready");
    const id = run(windowTool, "window", String(pid));
    const shot = join(out, name + ".png");
    run("screencapture", "-x", "-o", "-l", id, shot);
    assert(statSync(shot).size > 0);
    const result = read(join(extension, name + ".ready"));
    console.log("Canvas edit", result);
    appendFileSync(join(out, "edits.jsonl"), result + "\n");
    writeFileSync(join(extension, name + ".captured"), "");
  }
  await waitFor("complete");
}

async function browserTests(cwd) {
  const suites = [
    "workbench/contrib/editorCanvas/test/common/editorCanvasLayout",
    "workbench/contrib/editorCanvas/test/browser/editorCanvas",
    "workbench/contrib/editorCanvas/test/browser/editorCanvasWidgets",
    "workbench/test/browser/parts/editor/multiEditorTabsControl",
  ];
  for (const name of suites)
    assert(existsSync(join(cwd, "out/vs/" + name + ".test.js")), name);
  const list = join(tmp, "canvas-tests.txt");
  writeFileSync(
    list,
    suites.map((name) => "src/vs/" + name + ".test.ts").join("\n") + "\n",
  );
  const child = spawn(
    process.execPath,
    [
      "test/unit/browser/index.js",
      "--browser",
      "chromium-chrome",
      "--runList",
      list,
      "--grep",
      "Editor Canvas",
      "--workers",
      "1",
      "--stall-timeout",
      "120",
    ],
    { cwd, stdio: ["ignore", "pipe", "inherit"] },
  );
  let output = "";
  child.stdout.on("data", (chunk) => {
    output += chunk;
    process.stdout.write(chunk);
  });
  const [status] = await once(child, "close");
  writeFileSync(join(out, "browser.txt"), output);
  assert.equal(status, 0, "Canvas browser suites failed");
  assert.match(output, /\b27 passing\b/);
}

function installProbe() {
  mkdirSync(extension, { recursive: true });
  const user = join(profile, "data/User");
  mkdirSync(user, { recursive: true });
  writeFileSync(
    join(user, "settings.json"),
    JSON.stringify({
      "editor.fontSize": 24,
      "editor.minimap.enabled": false,
      "files.autoSave": "off",
      "window.title": "My Code",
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
      name: "shell-check",
      publisher: "local",
      version: "1.0.0",
      engines: { vscode: "^1.100.0" },
      activationEvents: ["onStartupFinished"],
      main: "./probe.cjs",
      capabilities: { untrustedWorkspaces: { supported: true } },
    }),
  );
}
async function invoke(stage, args) {
  for (const file of ["commands.json", "shell.txt"])
    rmSync(join(extension, file), { force: true });
  const proc = spawn(process.execPath, [cli, ...args, "--json"], {
    cwd: tmp,
    stdio: ["ignore", "pipe", "inherit"],
  });
  let result = "";
  proc.stdout.on("data", (chunk) => {
    result += chunk;
  });
  // Wait for the managed checkout to be created by the real CLI.
  const probe =
    stage === "install"
      ? setInterval(() => {
          if (existsSync(join(profile, "home"))) {
            clearInterval(probe);
            installProbe();
          }
        }, 200)
      : undefined;
  try {
    const [status] = await once(proc, "close");
    writeFileSync(join(out, stage + ".json"), result);
    assert.equal(status, 0, result);
    return JSON.parse(result);
  } finally {
    clearInterval(probe);
  }
}
async function inspect(stage, app) {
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
  await delay(30000);
  assert(alive(pid), "Editor exited within 30 seconds");
  const id = run(windowTool, "window", String(pid));
  const shot = join(out, stage + ".png");
  run("screencapture", "-x", "-o", "-l", id, shot);
  console.log(
    stage,
    "visible window",
    id,
    "PID",
    pid,
    run("sips", "-g", "pixelWidth", "-g", "pixelHeight", shot),
  );
  assert.deepEqual(
    JSON.parse(read(join(extension, "commands.json"))),
    stage === "stock" ? [] : [commands[mod]],
  );
  // VS Code's bash integration marks each command inside the redirected output.
  const shell = read(join(extension, "shell.txt")).replace(
    /\x1b\][^\x07]*\x07/g,
    "",
  );
  assert.deepEqual(shell.split(/\r?\n/), [
    home,
    run("git", "config", "--global", "user.name"),
  ]);
  console.log(
    "Integrated terminal HOME and Git name match the runner account.",
  );
  if (stage === "install")
    await step("unsaved edit and undo", () => checkEdits(pid));
}
async function quit(pid) {
  run(windowTool, "quit", String(pid));
  for (let i = 0; i < 60 && alive(pid); i++) await delay(500);
  assert(!alive(pid), "Editor did not quit");
}

assert(!existsSync(root));
await step("CLI build", () => {
  // Only the compiler and Node declarations from this branch's lockfile are needed.
  // guard:allow-bare-pnpm — this temporary check only runs on macOS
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
    { stdio: "inherit" },
  );
  execFileSync(
    join(tools, "node_modules/.bin/tsc6"),
    ["--typeRoots", join(tools, "node_modules/@types")],
    { cwd: pkg, stdio: "inherit" },
  );
  execFileSync(process.execPath, ["scripts/snapshot.ts"], {
    cwd: pkg,
    stdio: "inherit",
  });
});
run("git", "config", "--global", "user.name", "Local Fixture");
run("git", "config", "--global", "user.email", "fixture");
run("swiftc", join(import.meta.dirname, "window.swift"), "-o", windowTool);
requireSpace();
const watcher = spawn(windowTool, ["watch", join(out, "keychain.txt")], {
  stdio: "inherit",
});
let active;
try {
  active = await step("install", () => invoke("install", ["vscode", mod]));
  assert.equal(active.root, root);
  assert.equal(active.mod, mod);
  const first = active;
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
  const stamp = statSync(binary).mtimeMs;
  const marker = join(profile, "built", first.commit);
  const markerTime = statSync(marker).mtimeMs;
  const logSize = statSync(log).size;
  await step("check first window", () => inspect("install", first));
  await step("quit", () => quit(first.pid));
  active = undefined;
  await step("installed sizes", () => {
    for (const path of [
      root,
      first.cwd,
      profile,
      join(home, ".my-code-dev"),
      join(home, ".agent-native/mods"),
    ]) {
      if (existsSync(path))
        console.log("Installed KiB", run("du", "-sk", path));
    }
  });
  active = await step("reopen", () => invoke("reopen", ["open", "vscode"]));
  assert.equal(active.cwd, first.cwd);
  assert.equal(statSync(binary).mtimeMs, stamp);
  assert.equal(statSync(marker).mtimeMs, markerTime);
  assert.equal(statSync(log).size, logSize);
  await step("check cached window", () => inspect("reopen", active));
  await step("quit cached", () => quit(active.pid));
  active = undefined;
  let browserFailure;
  try {
    await step("27 browser tests", () => browserTests(first.cwd));
  } catch (error) {
    console.error(error);
    browserFailure = error;
  }
  await step("remove", () =>
    invoke("remove", ["remove", mod, "--repo", "vscode"]),
  );

  // Only discard the disposable mod build. Preserve the CLI checkout, state and profile.
  assert.match(first.commit, /^[a-f0-9]{40}$/);
  assert.equal(first.cwd, join(root, ".git/agent-native/launch", first.commit));
  await step("reclaim mod build", () =>
    run("git", "-C", root, "worktree", "remove", "--force", first.cwd),
  );
  requireSpace();
  active = await step("rebuild stock", () =>
    invoke("stock", ["open", "vscode"]),
  );
  assert.notEqual(active.commit, first.commit);
  const base = JSON.parse(read(join(root, ".git/agent-native/base.json"))).base;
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
      "scripts",
      "build/lib/i18n.resources.json",
    ),
    "",
  );
  assert(statSync(log).size > logSize);
  await step("check stock window", () => inspect("stock", active));
  await step("quit stock", () => quit(active.pid));
  active = undefined;
  assert.equal(
    watcher.exitCode,
    null,
    "The security dialog watcher exited early",
  );
  assert.match(read(join(out, "keychain.txt")), /^No keychain dialog observed/);
  if (browserFailure) throw browserFailure;
} finally {
  if (active?.pid && alive(active.pid)) {
    try {
      await quit(active.pid);
    } catch {
      console.error("Could not close editor");
    }
  }
  if (watcher.exitCode === null) {
    const stopped = once(watcher, "exit");
    watcher.kill();
    await stopped;
  }

  console.log(read(join(out, "keychain.txt")));
}
