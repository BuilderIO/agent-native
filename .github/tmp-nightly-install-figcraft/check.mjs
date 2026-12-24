// The only installer is the public npm command, run outside the checkout.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import {
  appendFileSync,
  existsSync,
  readFileSync,
  realpathSync,
  statfsSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { guarded } from "./guarded.mjs";
import { base, bundled, mod, stack, binaryHasCommand } from "./proof.mjs";
import { rawHostBlocked } from "./raw-host.mjs";

const [, , phase, version] = process.argv;
const spec = "an-mod@" + version;
const home = homedir();
const tmp = process.env.RUNNER_TEMP;
const root = join(home, ".agent-native/apps/figcraft");
const profile = join(root, ".git/agent-native/figcraft/config");
const stock = join(home, "Library/Application Support/FigCraft");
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

async function checked(program, args, cwd = tmp) {
  const result = await guarded(program, args, { cwd });
  if (result.refused) {
    current =
      result.cleanup === "gone"
        ? "DOWNLOAD_REFUSED"
        : "DOWNLOAD_REFUSED_CLEANUP_UNCERTAIN";
    throw Error();
  }
  assert.equal(result.status, 0);
  return result;
}
async function inspectPackage() {
  const { output } = await checked("npx", [
    "--yes",
    "--ignore-scripts",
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
async function open(modded) {
  const name = modded ? "INSTALL" : "OPEN_WITHOUT_MOD";
  assert(free() >= 8 * 1024 ** 3);
  const result = await step(name, () =>
    modded ? cli("figcraft", mod) : cli("open", "figcraft"),
  );
  const {
    state,
    pid,
    cwd,
    launch,
    commit,
    root: location,
    mod: installed,
  } = JSON.parse(result.output);
  assert(Number.isInteger(pid) && pid > 1);
  active = pid;
  current = name + "_WINDOW";
  assert.equal(state, "started");
  if (modded) {
    assert.equal(location, root);
    assert.equal(installed, mod);
  }
  assert.match(commit, /^[a-f0-9]{40}$/);
  assert.equal(cwd, join(root, ".git/agent-native/launch", commit));
  const binary = join(cwd, "target/My FigCraft.app/Contents/MacOS/My FigCraft");
  assert.deepEqual(launch, [binary]);
  assert.equal(run("git", "-C", cwd, "rev-parse", "HEAD"), commit);
  assert.equal(json(join(root, ".git/agent-native/base.json")).base, base);
  const lock = json(join(cwd, ".agent-native/mods.lock.json"));
  report({
    code: "INSTALLED_PATCHES",
    digests: lock.mods.map((m) => /^[a-f0-9]{64}$/.exec(m.digest)?.[0]),
  });
  stack(lock, modded);
  assert.equal(binaryHasCommand(readFileSync(binary)), modded);
  if (!modded) {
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
    for (let i = 0; i < 60; i++) {
      assert(alive(pid));
      try {
        if (run(windowTool, "window", String(pid))) break;
      } catch {
        // A just-started process may not be registered with AppKit yet.
      }
      await delay(500);
    }
    await delay(3000);
    assert.match(run(windowTool, "window", String(pid)), /^\d+$/);
    await quit(pid);
    active = undefined;
    assert(!existsSync(stock) && existsSync(join(profile, "state.json")));
  });
  report({
    code: modded ? "MODDED_WINDOW" : "STOCK_WINDOW",
    commandInBinary: modded,
  });
  return { binary, commit, cwd };
}

async function install() {
  assert(
    !existsSync(root) &&
      !existsSync(stock) &&
      !existsSync(join(home, ".agent-native/mods")),
  );
  assert(free() >= 8 * 1024 ** 3);
  await step("RUST", async () => {
    await checked("rustup", [
      "toolchain",
      "install",
      "1.95.0",
      "--profile",
      "minimal",
      "--no-self-update",
    ]);
    assert.match(run("rustc", "--version"), /^rustc 1\.95\.0 /);
    assert.match(run("cargo", "--version"), /^cargo 1\.95\.0 /);
  });
  run("git", "config", "--global", "user.name", "Fixture");
  run("git", "config", "--global", "user.email", "fixture");
  writeFileSync(handoff, JSON.stringify(await open(true)));
}

async function remove() {
  const { cwd, commit } = json(handoff);
  const result = await step("REMOVE", () =>
    cli("remove", mod, "--repo", "figcraft"),
  );
  const removed = JSON.parse(result.output);
  assert.equal(removed.root, root);
  stack(removed, false);
  report({ code: "REMOVED" });
  // As in the earlier Mac run, reclaim only the closed build after the public remove succeeds.
  assert.match(commit, /^[a-f0-9]{40}$/);
  assert.equal(cwd, join(root, ".git/agent-native/launch", commit));
  await step("RECLAIM", () =>
    run("git", "-C", root, "worktree", "remove", "--force", cwd),
  );
  const plain = await open(false);
  assert.equal(plain.commit, removed.commit);
  assert.notEqual(plain.commit, commit);
}
function verdict() {
  current = "UI_UNVERIFIED";
  assert.equal(read(join(tmp, "ui-result")), "verified");
}

let watcher;
let passed = false;
try {
  assert.equal(process.env.GITHUB_ACTIONS, "true");
  assert.equal(process.env.RUNNER_ENVIRONMENT, "github-hosted");
  assert.equal(process.env.AN_MOD_TEST_PROFILE, undefined);
  assert.equal(process.platform, "darwin");
  assert.equal(process.arch, "arm64");
  assert(!process.env.GH_TOKEN && !process.env.GITHUB_TOKEN);
  assert.match(version, /^\d+\.\d+\.\d+(-nightly-\d+)?$/);
  assert(["install", "remove"].includes(phase));
  await rawHostBlocked();
  if (phase === "install") {
    await step("PACKAGE", inspectPackage);
    current = "WINDOW_HELPER";
    run("swiftc", join(import.meta.dirname, "window.swift"), "-o", windowTool);
  }
  watcher = spawn(windowTool, ["watch", keychain], { stdio: "ignore" });
  await (phase === "install" ? install() : remove());
  await step("STILL_BLOCKED", () => rawHostBlocked());
  current = "KEYCHAIN";
  assert.equal(watcher.exitCode, null);
  assert.equal(watcher.signalCode, null);
  assert.equal(read(keychain), "clear");
  // Said before the picture's verdict, so that a mismatch no longer hides these two checks.
  report({ code: "NO_PROMPT_AND_STILL_BLOCKED", phase });
  if (phase === "remove") verdict();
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
