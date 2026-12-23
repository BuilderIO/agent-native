import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import {
  appendFileSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statfsSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const mod = process.argv[2];
const commands = {
  "vscode-live-component": "editor.action.toggleLiveComponent",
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
const spec = `an-mod@${process.env.TAG}`;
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

function inventory(name) {
  // Record names only, including dotfiles. Avoid following symlinks or collecting file contents.
  execFileSync("bash", [
    "-c",
    `
    cd "$HOME"
    find . -print 2>> "$1/inventory-errors.log" | LC_ALL=C sort > "$2/$3.paths"
    if [[ "$3" != before ]]; then
      LC_ALL=C comm -13 "$2/before.paths" "$2/$3.paths" > "$1/$3-created.txt"
    fi
  `,
    "inventory",
    out,
    tmp,
    name,
  ]);
}

function installProbe() {
  mkdirSync(extension, { recursive: true });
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
  // guard:allow-bare-pnpm - only runs on the macOS runner
  const proc = spawn("npx", ["--yes", spec, ...args, "--json"], {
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
  inventory(stage);
}
async function quit(pid) {
  run(windowTool, "quit", String(pid));
  for (let i = 0; i < 60 && alive(pid); i++) await delay(500);
  assert(!alive(pid), "Editor did not quit");
}

assert(!existsSync(root));
// Inspect the actual npx dependency tree before requesting any app source.
const wrapper = realpathSync(process.env.PUBLIC_CLI);
const cli = createRequire(wrapper).resolve("@agent-native/mod/cli");
const dist = dirname(cli);
const version = (dir) => JSON.parse(read(join(dir, "package.json"))).version;
console.log("an-mod", version(dirname(wrapper)));
console.log("@agent-native/mod", version(dirname(dist)));
const catalog = join(dist, "catalog.json");
if (
  !existsSync(catalog) ||
  !JSON.parse(read(catalog)).apps?.some(
    (app) => app.id === "vscode" && app.repo === "microsoft/vscode" && app.base,
  )
) {
  throw Error(`${spec} lacks desktop VS Code support. No app downloaded.`);
}
const plan = JSON.parse(
  run("npx", "--yes", spec, "vscode", mod, "--plan", "--json"),
);
assert.equal(plan.repo, "microsoft/vscode");
assert.equal(plan.mod.id, mod);
assert(!existsSync(root));
run("git", "config", "--global", "user.name", "Local Fixture");
run("git", "config", "--global", "user.email", "fixture");
run("swiftc", join(import.meta.dirname, "window.swift"), "-o", windowTool);
requireSpace();
inventory("before");
const watcher = spawn(windowTool, ["watch", join(out, "keychain.txt")], {
  stdio: "inherit",
});
let active;
try {
  active = await step("install", () => invoke("install", ["vscode", mod]));
  assert.equal(active.root, root);
  assert.equal(active.mod, mod);
  const first = active;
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
  await step("remove", () =>
    invoke("remove", ["remove", mod, "--repo", "vscode"]),
  );
  inventory("remove");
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
    ),
    "",
  );
  assert(statSync(log).size > logSize);
  await step("check stock window", () => inspect("stock", active));
  await step("quit stock", () => quit(active.pid));
  active = undefined;
} finally {
  if (active?.pid && alive(active.pid)) {
    try {
      await quit(active.pid);
    } catch {
      console.error("Could not close editor");
    }
  }
  const observerExit = watcher.exitCode;
  if (observerExit === null) watcher.kill();
  inventory("final");
  if (existsSync(log)) copyFileSync(log, join(out, "build.log"));
  const observed = read(join(out, "keychain.txt"));
  console.log(observed);
  assert.match(observed, /^No keychain dialog observed/);
  assert.equal(observerExit, null, "Window observer exited unexpectedly");
}
