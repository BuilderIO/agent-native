import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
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
import { createConnection } from "node:net";
import { homedir } from "node:os";
import { basename, join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const mod = "figcraft-explode-layers";
const modCommand = "view.explodeLayers";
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
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");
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
  assert.equal(code.includes(modCommand), stage !== "stock");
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
  const present = readFileSync(launch[0]).includes(Buffer.from(modCommand));
  console.log(stage, modCommand, "in running executable", present);
  assert.equal(present, stage !== "stock");
  inventory(stage);
}

async function quit(pid) {
  run(windowTool, "quit", String(pid));
  for (let i = 0; i < 60 && alive(pid); i++) await delay(500);
  assert(!alive(pid), "Editor did not quit");
}

class ControlClient {
  constructor(socket, token) {
    this.socket = socket;
    this.token = token;
    this.nextId = 1;
    this.buffer = "";
    this.pending = new Map();
    socket.setEncoding("utf8");
    socket.on("data", (chunk) => {
      this.buffer += chunk;
      for (;;) {
        const nl = this.buffer.indexOf("\n");
        if (nl < 0) break;
        const line = this.buffer.slice(0, nl).trim();
        this.buffer = this.buffer.slice(nl + 1);
        if (!line) continue;
        const msg = JSON.parse(line);
        const entry = this.pending.get(msg.id);
        if (!entry) continue;
        this.pending.delete(msg.id);
        clearTimeout(entry.timer);
        if (msg.ok) entry.resolve(msg.result);
        else entry.reject(new Error(msg.error || "control request failed"));
      }
    });
    socket.on("close", () => {
      for (const [, entry] of this.pending) {
        clearTimeout(entry.timer);
        entry.reject(new Error("control connection closed"));
      }
      this.pending.clear();
    });
  }

  static async connect(port, token, timeoutMs = 30000) {
    const deadline = Date.now() + timeoutMs;
    let lastError;
    while (Date.now() < deadline) {
      try {
        const socket = await new Promise((resolveSocket, rejectSocket) => {
          const s = createConnection({ host: "127.0.0.1", port });
          s.once("connect", () => resolveSocket(s));
          s.once("error", rejectSocket);
        });
        return new ControlClient(socket, token);
      } catch (err) {
        lastError = err;
        await delay(400);
      }
    }
    throw new Error(
      `Could not connect to FigCraft control port ${port}: ${lastError?.message}`,
    );
  }

  call(method, params = {}, timeoutMs = 30000) {
    const id = this.nextId++;
    const payload = JSON.stringify({ id, method, params, token: this.token });
    return new Promise((resolveCall, rejectCall) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        rejectCall(new Error(`Control request ${method} timed out`));
      }, timeoutMs);
      this.pending.set(id, { resolve: resolveCall, reject: rejectCall, timer });
      this.socket.write(payload + "\n");
    });
  }

  close() {
    this.socket.end();
  }
}

function preloadInterFonts(fontsDir) {
  const repoDir = join(tmp, "craft-fonts");
  const commit = "0a3de2629c4138c3afc0edba320e4cd3748d5300";
  const installed = [];
  try {
    rmSync(repoDir, { recursive: true, force: true });
    run("git", "init", repoDir);
    run(
      "git",
      "-C",
      repoDir,
      "remote",
      "add",
      "origin",
      "https://github.com/storytold/craft-fonts.git",
    );
    run(
      "git",
      "-C",
      repoDir,
      "fetch",
      "--depth",
      "1",
      "--filter=blob:none",
      "origin",
      commit,
    );
    const files = run(
      "git",
      "-C",
      repoDir,
      "ls-tree",
      "-r",
      "--name-only",
      commit,
    )
      .split("\n")
      .filter((f) => /inter.*\.(ttf|otf)$/i.test(f));
    if (files.length > 0) {
      run("git", "-C", repoDir, "checkout", commit, "--", ...files);
      mkdirSync(fontsDir, { recursive: true });
      for (const rel of files) {
        const dest = join(fontsDir, basename(rel));
        copyFileSync(join(repoDir, rel), dest);
        installed.push(dest);
      }
    }
    console.log(
      "Preloaded Inter font files into isolated profile:",
      installed.length,
    );
  } catch (err) {
    console.log(
      "Inter font preload skipped (will dismiss dialog if shown):",
      err.message,
    );
  } finally {
    rmSync(repoDir, { recursive: true, force: true });
  }
  return installed;
}

async function waitWindowId(pid, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const id = run(windowTool, "window", String(pid));
      if (id) return id;
    } catch {
      await delay(500);
    }
  }
  throw new Error(`No visible window for PID ${pid}`);
}

async function checkExplodeLayers(bin) {
  const designSrc = join(import.meta.dirname, "solstice-checkout.figcraft");
  assert(existsSync(designSrc), "Missing temporary solstice-checkout.figcraft");
  const design = join(tmp, "solstice-checkout.figcraft");
  copyFileSync(designSrc, design);
  const designShaBefore = sha256(readFileSync(design));

  const fontsDir = join(profile, "Fonts");
  const preloadedFonts = preloadInterFonts(fontsDir);

  const port = 17979;
  const token = randomBytes(24).toString("hex");
  const child = spawn(bin, ["--fresh", "--control", String(port), design], {
    cwd: tmp,
    env: { ...process.env, FIGCRAFT_CONTROL_TOKEN: token },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let stderrLog = "";
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (chunk) => {
    stderrLog += chunk;
  });

  let ctrl;
  try {
    ctrl = await ControlClient.connect(port, token, 30000);
    const winId = await waitWindowId(child.pid, 30000);

    // Wait for Solstice Checkout tab to load and font indexing to finish.
    let ui;
    for (let i = 0; i < 40; i++) {
      ui = await ctrl.call("ui.inspect", {});
      if (ui.home === false && Array.isArray(ui.tabs) && ui.tabs.length > 0)
        break;
      await delay(250);
    }
    assert.equal(ui?.home, false, "App stayed on Home screen");
    assert(ui.tabs.length > 0, "Solstice Checkout did not open");

    // Wait for async font check and dismiss Missing fonts dialog if present.
    await delay(2500);
    let missingFontsObserved = false;
    for (let i = 0; i < 10; i++) {
      ui = await ctrl.call("ui.inspect", {});
      if (ui.missingFonts) {
        missingFontsObserved = true;
        console.log(
          "Dismissing Missing fonts dialog:",
          JSON.stringify(ui.missingFonts),
        );
        await ctrl.call("ui.input", { events: [{ key: "Escape" }] });
        await delay(400);
      } else {
        break;
      }
    }
    ui = await ctrl.call("ui.inspect", {});
    assert.equal(
      ui.missingFonts,
      null,
      "Missing fonts dialog still open before screenshots",
    );

    // Fit the frame cleanly in the canvas.
    await ctrl.call("engine.execute", { command: "view.zoomFit", params: {} });
    await delay(600);

    const docBefore = await ctrl.call("document.inspect", { depth: 10 });
    assert.equal(docBefore.dirty, false, "Document started dirty");
    ui = await ctrl.call("ui.inspect", {});
    assert.equal(
      ui.missingFonts,
      null,
      "Missing fonts dialog opened after fit",
    );
    const [x0, y0, x1, y1] = ui.canvas.rect;
    const cx = Math.round((x0 + x1) / 2);
    const cy = Math.round((y0 + y1) / 2);
    console.log("Canvas rect:", ui.canvas.rect, "center:", [cx, cy]);

    const captureStep = async (name) => {
      await delay(250);
      const state = await ctrl.call("ui.inspect", {});
      assert.equal(
        state.missingFonts,
        null,
        `Missing fonts dialog present during ${name}`,
      );
      const shot = join(out, name + ".png");
      run("screencapture", "-x", "-o", "-l", winId, shot);
      const buf = readFileSync(shot);
      assert(buf.length > 1000, `Screenshot ${name} unexpectedly small`);
      console.log(
        name,
        "bytes:",
        buf.length,
        "sha256:",
        sha256(buf).slice(0, 12),
        "framesDrawn:",
        state.framesDrawn,
        run("sips", "-g", "pixelWidth", "-g", "pixelHeight", shot),
      );
      return buf;
    };

    // 1. Flat design before Explode Layers.
    const flatBuf = await captureStep("explode-01-flat");

    // 2. Turn on Explode Layers via Shift+3 and collect rough-floor frame times.
    await ctrl.call("ui.set", { resetFrameStats: true });
    const keyRes = await ctrl.call("ui.key", { key: "3", shift: true });
    assert.equal(
      keyRes.command,
      modCommand,
      `Expected ${modCommand}, got ${JSON.stringify(keyRes)}`,
    );
    await delay(2200);
    const openInspect = await ctrl.call("ui.inspect", {});
    const openStats = {
      framesDrawn: openInspect.framesDrawn,
      frameTimes: openInspect.frameTimes,
      frameMs: openInspect.frameMs,
      renderMs: openInspect.renderMs,
    };
    const openBuf = await captureStep("explode-02-open");

    // 3. Rotate (orbit drag across the canvas) and collect rough-floor frame times.
    await ctrl.call("ui.set", { resetFrameStats: true });
    const startX = cx - 45;
    const startY = cy;
    await ctrl.call("ui.input", { events: [{ down: [startX, startY] }] });
    await delay(40);
    const dragSteps = 10;
    for (let i = 1; i <= dragSteps; i++) {
      const nx = Math.round(startX + (135 * i) / dragSteps);
      const ny = Math.round(startY - (35 * i) / dragSteps);
      await ctrl.call("ui.input", { events: [{ move: [nx, ny] }] });
      await delay(45);
    }
    await ctrl.call("ui.input", {
      events: [{ up: [startX + 135, startY - 35] }],
    });
    await delay(1000);
    const rotateInspect = await ctrl.call("ui.inspect", {});
    const rotateStats = {
      framesDrawn: rotateInspect.framesDrawn,
      frameTimes: rotateInspect.frameTimes,
      frameMs: rotateInspect.frameMs,
      renderMs: rotateInspect.renderMs,
    };
    const rotatedBuf = await captureStep("explode-03-rotated");

    // 4. Change spread via mouse wheel scroll and collect rough-floor frame times.
    await ctrl.call("ui.set", { resetFrameStats: true });
    await ctrl.call("ui.input", { events: [{ move: [cx, cy] }] });
    await delay(40);
    for (let i = 0; i < 5; i++) {
      await ctrl.call("ui.input", { events: [{ scroll: [0, 120] }] });
      await delay(70);
    }
    await delay(1200);
    const spreadInspect = await ctrl.call("ui.inspect", {});
    const spreadStats = {
      framesDrawn: spreadInspect.framesDrawn,
      frameTimes: spreadInspect.frameTimes,
      frameMs: spreadInspect.frameMs,
      renderMs: spreadInspect.renderMs,
    };
    const spreadBuf = await captureStep("explode-04-spread");

    // 5. Turn off Explode Layers with Escape and settle back flat.
    await ctrl.call("ui.input", { events: [{ key: "Escape" }] });
    await delay(2000);
    const closedBuf = await captureStep("explode-05-closed");

    // Verify screenshots changed across every transition.
    assert.notEqual(
      Buffer.compare(flatBuf, openBuf),
      0,
      "Flat and open screenshots are identical",
    );
    assert.notEqual(
      Buffer.compare(openBuf, rotatedBuf),
      0,
      "Open and rotated screenshots are identical",
    );
    assert.notEqual(
      Buffer.compare(rotatedBuf, spreadBuf),
      0,
      "Rotated and spread screenshots are identical",
    );
    assert.notEqual(
      Buffer.compare(spreadBuf, closedBuf),
      0,
      "Spread and closed screenshots are identical",
    );

    // Verify document state, undo history, and file bytes are completely unchanged.
    const docAfter = await ctrl.call("document.inspect", { depth: 10 });
    assert.equal(docAfter.dirty, false, "Explode layers marked document dirty");
    assert.deepEqual(
      docAfter.pages,
      docBefore.pages,
      "Document layer tree changed",
    );
    assert.deepEqual(
      docAfter.history,
      docBefore.history,
      "Undo/redo history changed",
    );
    const designShaAfter = sha256(readFileSync(design));
    assert.equal(
      designShaAfter,
      designShaBefore,
      "Design file on disk changed",
    );

    const metrics = {
      note: "Rough floor only: GitHub macos-15 runner uses a virtual display without a normal GPU.",
      preloadedInterFonts: preloadedFonts.length,
      missingFontsObserved,
      designSha256Before: designShaBefore,
      designSha256After: designShaAfter,
      documentDirty: docAfter.dirty,
      history: docAfter.history,
      open: openStats,
      rotate: rotateStats,
      spread: spreadStats,
    };
    writeFileSync(
      join(out, "explode-metrics.json"),
      JSON.stringify(metrics, null, 2) + "\n",
    );
    console.log("Explode layers live check passed:", JSON.stringify(metrics));

    try {
      await ctrl.call("app.quit", {});
    } catch {
      // app.quit may close the socket as the app exits.
    }
    for (let i = 0; i < 60 && alive(child.pid); i++) await delay(250);
    if (alive(child.pid)) await quit(child.pid);
  } finally {
    ctrl?.close();
    if (alive(child.pid)) {
      try {
        await quit(child.pid);
      } catch {
        child.kill("SIGKILL");
      }
    }
    if (stderrLog) writeFileSync(join(out, "explode-stderr.log"), stderrLog);
    for (const f of preloadedFonts) rmSync(f, { force: true });
    rmSync(design, { force: true });
  }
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

  await step("check explode layers on Solstice Checkout", () =>
    checkExplodeLayers(first.launch[0]),
  );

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
