import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import {
  appendFileSync,
  existsSync,
  readFileSync,
  statfsSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const mod = "figcraft-compare-gaps";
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
const root = join(home, ".agent-native/apps/figcraft");
const profile = join(root, ".git/agent-native/figcraft/config");
const stock = join(home, "Library/Application Support/FigCraft");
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
    free() >= 8 * 1024 ** 3,
    "Less than 8 GiB free. Stopping before the FigCraft build.",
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

async function invoke(stage, args) {
  const proc = spawn(process.execPath, [cli, ...args, "--json"], {
    cwd: tmp,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let diagnostics = "";
  proc.stderr.setEncoding("utf8");
  proc.stderr.on("data", (chunk) => {
    process.stderr.write(chunk);
    if (stage === "reopen") diagnostics += chunk;
  });
  let result = "";
  proc.stdout.on("data", (chunk) => {
    result += chunk;
  });
  const [status] = await once(proc, "close");
  writeFileSync(join(out, stage + ".json"), result);
  assert.equal(status, 0, result);
  if (stage === "reopen") {
    writeFileSync(join(out, "reopen.log"), diagnostics);
    assert.match(diagnostics, /^\s*Finished\b/m, "Missing Cargo build output");
    assert.doesNotMatch(diagnostics, /^\s*Compiling\b/m);
  }
  return JSON.parse(result);
}
async function inspect(stage, app) {
  const { pid, cwd, launch } = app;
  assert.equal(app.state, "started");
  assert(Number.isInteger(pid) && pid > 1);
  assert.equal(
    launch[0],
    join(cwd, "target/My FigCraft.app/Contents/MacOS/My FigCraft"),
  );
  const code = read(join(cwd, "crates/engine/src/cmd/view.rs"));
  assert.equal(code.includes("view.compareGaps"), stage !== "stock");
  assert.equal(existsSync(stock), false, "Stock FigCraft data was created");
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
  const command = "view.compareGaps";
  const present = readFileSync(launch[0]).includes(Buffer.from(command));
  console.log(stage, command, "in running executable", present);
  assert.equal(present, stage !== "stock");
  inventory(stage);
}
async function quit(pid) {
  run(windowTool, "quit", String(pid));
  for (let i = 0; i < 60 && alive(pid); i++) await delay(500);
  assert(!alive(pid), "Editor did not quit");
}

assert(!existsSync(root));
assert(!existsSync(stock));
await step("CLI build", () => {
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
inventory("before");
const watcher = spawn(windowTool, ["watch", join(out, "keychain.txt")], {
  stdio: "inherit",
});
let active;
try {
  active = await step("install", () => invoke("install", ["figcraft", mod]));
  assert.equal(active.root, root);
  assert.equal(active.mod, mod);
  const first = active;
  const binary = join(first.cwd, "target/release/figcraft");
  const stamp = statSync(binary).mtimeMs;
  assert.equal(
    JSON.parse(read(join(root, ".git/agent-native/base.json"))).base,
    "7caa0f2a188a0ce83e7d50562dfff50d81705d20",
  );
  await step("check first window", () => inspect("install", first));
  await step("quit", () => quit(first.pid));
  active = undefined;
  await step("installed sizes", () => {
    for (const path of [
      root,
      first.cwd,
      profile,
      join(home, ".cargo"),
      join(home, ".agent-native/mods"),
    ]) {
      if (existsSync(path))
        console.log("Installed KiB", run("du", "-sk", path));
    }
  });
  active = await step("reopen", () => invoke("reopen", ["open", "figcraft"]));
  assert.equal(active.cwd, first.cwd);
  assert.equal(statSync(binary).mtimeMs, stamp);
  console.log("Cargo reused the original release binary.");
  assert(
    existsSync(join(profile, "state.json")),
    "No preferences in the isolated profile",
  );
  await step("check cached window", () => inspect("reopen", active));
  await step("quit cached", () => quit(active.pid));
  active = undefined;
  await step("remove", () =>
    invoke("remove", ["remove", mod, "--repo", "figcraft"]),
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
    invoke("stock", ["open", "figcraft"]),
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
      "crates",
      "apps",
    ),
    "",
  );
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
  const external = read(join(out, "final-created.txt"))
    .split("\n")
    .filter((line) => !line.startsWith("./.agent-native/apps/figcraft/"));
  writeFileSync(join(out, "outside-checkout.txt"), external.join("\n") + "\n");
  assert(!existsSync(stock), "Stock FigCraft profile was modified");
  const observed = read(join(out, "keychain.txt"));
  console.log(observed);
  assert.match(observed, /^No keychain dialog observed/);
  assert.equal(observerExit, null, "Window observer exited unexpectedly");
}
