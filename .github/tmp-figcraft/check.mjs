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
import { inflateSync } from "node:zlib";

import { generateNotices } from "./notices.mjs";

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
const mouseTool = join(tmp, "figcraft-mouse");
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

function decodePng(buf) {
  let off = 8;
  let w = 0;
  let h = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString("ascii", off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === "IHDR") {
      w = data.readUInt32BE(0);
      h = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === "IDAT") {
      idat.push(data);
    } else if (type === "IEND") {
      break;
    }
    off += 12 + len;
  }
  const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : 0;
  if (bitDepth !== 8 || !bpp || !w || !h) {
    throw new Error(
      `Unsupported PNG format: ${w}x${h} bitDepth=${bitDepth} colorType=${colorType}`,
    );
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = w * bpp;
  const rgba = Buffer.alloc(w * h * 4);
  const prev = Buffer.alloc(stride);
  const cur = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const filter = raw[y * (stride + 1)];
    const rowOff = y * (stride + 1) + 1;
    for (let i = 0; i < stride; i++) {
      const x = raw[rowOff + i];
      const a = i >= bpp ? cur[i - bpp] : 0;
      const b = prev[i];
      const c = i >= bpp ? prev[i - bpp] : 0;
      let v = x;
      if (filter === 1) v = (x + a) & 255;
      else if (filter === 2) v = (x + b) & 255;
      else if (filter === 3) v = (x + ((a + b) >> 1)) & 255;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        const pr = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
        v = (x + pr) & 255;
      }
      cur[i] = v;
    }
    for (let x = 0; x < w; x++) {
      const si = x * bpp;
      const di = (y * w + x) * 4;
      rgba[di] = cur[si];
      rgba[di + 1] = cur[si + 1];
      rgba[di + 2] = cur[si + 2];
      rgba[di + 3] = bpp === 4 ? cur[si + 3] : 255;
    }
    cur.copy(prev);
  }
  return { w, h, rgba };
}

function analyzeExplodeShot(img, rect) {
  const [rx0, ry0, rx1, ry1] = rect;
  const scale = img.h / ry1;
  const sx = (v) => Math.max(0, Math.min(img.w - 1, Math.round(v * scale)));
  const sy = (v) => Math.max(0, Math.min(img.h - 1, Math.round(v * scale)));
  const bgIdx = (sy(ry0 + 30) * img.w + sx(rx0 + 10)) * 4;
  const br = img.rgba[bgIdx];
  const bg = img.rgba[bgIdx + 1];
  const bb = img.rgba[bgIdx + 2];

  const ax0 = sx(rx0 + 8);
  const ax1 = sx(rx1 - 8);
  const ay0 = sy(ry0 + 24);
  const ay1 = sy(ry1 - 115);
  let nonBg = 0;
  let artTotal = 0;
  for (let y = ay0; y < ay1; y++) {
    for (let x = ax0; x < ax1; x++) {
      const i = (y * img.w + x) * 4;
      const d =
        Math.abs(img.rgba[i] - br) +
        Math.abs(img.rgba[i + 1] - bg) +
        Math.abs(img.rgba[i + 2] - bb);
      if (d > 24) nonBg++;
      artTotal++;
    }
  }

  // The floating 3D Explode Layers HUD pill sits centered above the bottom toolbar and uses the
  // emerald-teal accent for its Spread slider fill.
  const hx0 = sx(rx0 + 16);
  const hx1 = sx(rx1 - 16);
  const hy0 = sy(ry1 - 115);
  const hy1 = sy(ry1 - 65);
  let hudAccentCount = 0;
  let hudAccentMaxX = 0;
  for (let y = hy0; y < hy1; y++) {
    for (let x = hx0; x < hx1; x++) {
      const i = (y * img.w + x) * 4;
      const r = img.rgba[i];
      const g = img.rgba[i + 1];
      const b = img.rgba[i + 2];
      if (g > 150 && g - r > 55 && b > 90) {
        hudAccentCount++;
        if (x > hudAccentMaxX) hudAccentMaxX = x;
      }
    }
  }

  return {
    w: img.w,
    h: img.h,
    scale: Number(scale.toFixed(3)),
    bg: [br, bg, bb],
    artNonBgFraction: Number((nonBg / Math.max(1, artTotal)).toFixed(4)),
    hudAccentCount,
    hudAccentMaxX,
  };
}

function diffCanvasRegion(a, b, rect, includeHud = false) {
  assert.equal(a.w, b.w, "Screenshot widths differ");
  assert.equal(a.h, b.h, "Screenshot heights differ");
  const [rx0, ry0, rx1, ry1] = rect;
  const scale = a.h / ry1;
  const sx = (v) => Math.max(0, Math.min(a.w - 1, Math.round(v * scale)));
  const sy = (v) => Math.max(0, Math.min(a.h - 1, Math.round(v * scale)));
  const x0 = sx(rx0 + 8);
  const x1 = sx(rx1 - 8);
  const y0 = sy(ry0 + (includeHud ? 8 : 24));
  const y1 = sy(ry1 - (includeHud ? 8 : 115));
  let diff = 0;
  let total = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * a.w + x) * 4;
      const d =
        Math.abs(a.rgba[i] - b.rgba[i]) +
        Math.abs(a.rgba[i + 1] - b.rgba[i + 1]) +
        Math.abs(a.rgba[i + 2] - b.rgba[i + 2]);
      if (d > 12) diff++;
      total++;
    }
  }
  return Number((diff / Math.max(1, total)).toFixed(5));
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

    const pointerLogPath = join(out, "explode-pointer.log");
    writeFileSync(pointerLogPath, "");
    const logPointer = async (label, sent = null) => {
      const [state, doc] = await Promise.all([
        ctrl.call("ui.inspect", {}),
        ctrl.call("document.inspect", { depth: 1 }),
      ]);
      const entry = {
        ts: new Date().toISOString(),
        step: label,
        sent,
        cursor: state.cursor ?? null,
        framesDrawn: state.framesDrawn ?? null,
        selection: doc.selection ?? [],
        missingFonts: state.missingFonts ?? null,
      };
      const line = JSON.stringify(entry);
      appendFileSync(pointerLogPath, line + "\n");
      console.log("PTR", line);
      return { state, doc };
    };

    const captureStep = async (name) => {
      // Park the pointer in a quiet corner of the canvas so hover outlines never skew comparisons.
      const park = [Math.round(x0 + 12), Math.round(y0 + 12)];
      await ctrl.call("ui.input", { events: [{ move: park }] });
      await delay(250);
      const { state } = await logPointer(`capture:${name}`, { move: park });
      assert.equal(
        state.missingFonts,
        null,
        `Missing fonts dialog present during ${name}`,
      );
      const shot = join(out, name + ".png");
      run("screencapture", "-x", "-o", "-l", winId, shot);
      const buf = readFileSync(shot);
      assert(buf.length > 1000, `Screenshot ${name} unexpectedly small`);
      const decoded = decodePng(buf);
      const analysis = analyzeExplodeShot(decoded, ui.canvas.rect);
      console.log(
        name,
        "bytes:",
        buf.length,
        "sha256:",
        sha256(buf).slice(0, 12),
        "framesDrawn:",
        state.framesDrawn,
        "analysis:",
        JSON.stringify(analysis),
      );
      return { buf, img: decoded, analysis };
    };

    // 1. Flat design before Explode Layers.
    const flatShot = await captureStep("explode-01-flat");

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
    const openShot = await captureStep("explode-02-open");

    // 3. Rotate (orbit drag starting directly on the tilted stack) with a real held mouse button.
    await ctrl.call("ui.set", { resetFrameStats: true });
    const startX = Math.round(cx - 45);
    const startY = cy;
    const endX = Math.round(cx + 90);
    const endY = Math.round(cy - 35);
    await logPointer("rotate:before");
    try {
      // The canvas must turn while the window stays where it is. The helper checks everything again before each step.
      const place = run(windowTool, "front", String(child.pid), winId);
      const answer = run(
        mouseTool,
        winId,
        String(child.pid),
        ...place.split(" "),
        ...[startX, startY, endX - startX, endY - startY, 1].map(String),
      );
      console.log("MOUSE", answer);
      const { code, movedX, movedY } = JSON.parse(answer);
      assert.deepEqual([code, movedX, movedY], ["OK", 0, 0]);
    } catch (err) {
      const details =
        (err?.stderr ? String(err.stderr).trim() : "") ||
        (err?.message ? String(err.message) : String(err));
      writeFileSync(join(out, "explode-drag-error.txt"), details + "\n");
      console.error("Real mouse drag failed:\n" + details);
      try {
        run("screencapture", "-x", join(out, "explode-drag-blocked.png"));
      } catch {
        // Best-effort full-screen capture for diagnostics.
      }
      throw err;
    }
    await delay(1000);
    const { state: rotateInspect, doc: afterRotateDoc } = await logPointer(
      "rotate:up-settled",
      { drag: [startX, startY, endX, endY] },
    );
    const rotateStats = {
      framesDrawn: rotateInspect.framesDrawn,
      frameTimes: rotateInspect.frameTimes,
      frameMs: rotateInspect.frameMs,
      renderMs: rotateInspect.renderMs,
    };
    const rotatedShot = await captureStep("explode-03-rotated");

    // 4. Change spread via mouse wheel scroll while still in Explode Layers and log every step.
    await ctrl.call("ui.set", { resetFrameStats: true });
    await ctrl.call("ui.input", { events: [{ move: [cx, cy] }] });
    await delay(50);
    await logPointer("spread:move", { move: [cx, cy] });
    for (let i = 1; i <= 5; i++) {
      await ctrl.call("ui.input", { events: [{ scroll: [0, 120] }] });
      await delay(70);
      await logPointer(`spread:scroll-${i}`, { scroll: [0, 120] });
    }
    await delay(1200);
    const { state: spreadInspect, doc: afterSpreadDoc } = await logPointer(
      "spread:settled",
      null,
    );
    const spreadStats = {
      framesDrawn: spreadInspect.framesDrawn,
      frameTimes: spreadInspect.frameTimes,
      frameMs: spreadInspect.frameMs,
      renderMs: spreadInspect.renderMs,
    };
    const spreadShot = await captureStep("explode-04-spread");

    // 5. Turn off Explode Layers with Escape and settle back flat.
    await ctrl.call("ui.input", { events: [{ key: "Escape" }] });
    await delay(2000);
    await logPointer("escape:settled", { key: "Escape" });
    const closedShot = await captureStep("explode-05-closed");

    // Evaluate all visual, selection, and document assertions AFTER saving all 5 screenshots and
    // pointer logs so any failure still leaves full evidence in the artifact.
    const docAfter = await ctrl.call("document.inspect", { depth: 10 });
    const designShaAfter = sha256(readFileSync(design));
    const scaleSq = flatShot.analysis.scale * flatShot.analysis.scale;
    const minHudPx = Math.round(60 * scaleSq);
    const diffs = {
      openVsFlat: diffCanvasRegion(flatShot.img, openShot.img, ui.canvas.rect),
      rotatedVsOpen: diffCanvasRegion(
        openShot.img,
        rotatedShot.img,
        ui.canvas.rect,
      ),
      spreadVsRotated: diffCanvasRegion(
        rotatedShot.img,
        spreadShot.img,
        ui.canvas.rect,
      ),
      closedVsSpread: diffCanvasRegion(
        spreadShot.img,
        closedShot.img,
        ui.canvas.rect,
      ),
      closedVsFlatCanvas: diffCanvasRegion(
        flatShot.img,
        closedShot.img,
        ui.canvas.rect,
        true,
      ),
    };

    const failures = [];
    const check = (cond, msg) => {
      if (!cond) failures.push(msg);
    };
    check(
      flatShot.analysis.hudAccentCount === 0,
      `Flat shot unexpectedly shows 3D HUD accent (${flatShot.analysis.hudAccentCount} px)`,
    );
    check(
      flatShot.analysis.artNonBgFraction >= 0.08,
      `Flat canvas looks empty (artNonBg=${flatShot.analysis.artNonBgFraction})`,
    );
    check(
      openShot.analysis.hudAccentCount >= minHudPx,
      `3D HUD not visible after Shift+3 (hudAccentCount=${openShot.analysis.hudAccentCount} < ${minHudPx})`,
    );
    check(
      openShot.analysis.artNonBgFraction >= 0.08,
      `Open 3D canvas looks empty (artNonBg=${openShot.analysis.artNonBgFraction})`,
    );
    check(
      diffs.openVsFlat >= 0.05,
      `Open shot did not visibly change from flat (diff=${diffs.openVsFlat})`,
    );
    check(
      JSON.stringify(afterRotateDoc.selection) ===
        JSON.stringify(docBefore.selection),
      `Orbit drag selected a layer (before=${JSON.stringify(docBefore.selection)}, after=${JSON.stringify(afterRotateDoc.selection)})`,
    );
    check(
      rotatedShot.analysis.hudAccentCount >= minHudPx,
      `3D Explode closed during rotate (hudAccentCount=${rotatedShot.analysis.hudAccentCount} < ${minHudPx})`,
    );
    check(
      rotatedShot.analysis.artNonBgFraction >= 0.08,
      `Canvas empty after rotate (artNonBg=${rotatedShot.analysis.artNonBgFraction})`,
    );
    check(
      diffs.rotatedVsOpen >= 0.02,
      `Rotate drag did not visibly orbit 3D layers (diff=${diffs.rotatedVsOpen})`,
    );
    check(
      JSON.stringify(afterSpreadDoc.selection) ===
        JSON.stringify(docBefore.selection),
      `Spread scroll changed selection (before=${JSON.stringify(docBefore.selection)}, after=${JSON.stringify(afterSpreadDoc.selection)})`,
    );
    check(
      spreadShot.analysis.hudAccentCount >= minHudPx,
      `3D Explode closed during spread (hudAccentCount=${spreadShot.analysis.hudAccentCount} < ${minHudPx})`,
    );
    check(
      spreadShot.analysis.hudAccentMaxX >
        rotatedShot.analysis.hudAccentMaxX + 8 * flatShot.analysis.scale,
      `Spread slider fill did not move right (rotated maxX=${rotatedShot.analysis.hudAccentMaxX}, spread maxX=${spreadShot.analysis.hudAccentMaxX})`,
    );
    check(
      spreadShot.analysis.artNonBgFraction >= 0.08,
      `Canvas empty after spread (artNonBg=${spreadShot.analysis.artNonBgFraction})`,
    );
    check(
      diffs.spreadVsRotated >= 0.01,
      `Spread scroll did not visibly widen 3D layers (diff=${diffs.spreadVsRotated})`,
    );
    check(
      closedShot.analysis.hudAccentCount === 0,
      `3D HUD still visible after Escape (hudAccentCount=${closedShot.analysis.hudAccentCount})`,
    );
    check(
      closedShot.analysis.artNonBgFraction >= 0.08,
      `Canvas empty after Escape (artNonBg=${closedShot.analysis.artNonBgFraction})`,
    );
    check(
      diffs.closedVsSpread >= 0.05,
      `Escape did not visibly return from spread (diff=${diffs.closedVsSpread})`,
    );
    check(
      diffs.closedVsFlatCanvas <= 0.002,
      `Canvas after Escape does not match explode-01-flat (diff=${diffs.closedVsFlatCanvas})`,
    );
    check(docAfter.dirty === false, "Explode layers marked document dirty");
    check(
      JSON.stringify(docAfter.pages) === JSON.stringify(docBefore.pages),
      "Document layer tree changed",
    );
    check(
      JSON.stringify(docAfter.history) === JSON.stringify(docBefore.history),
      "Undo/redo history changed",
    );
    check(
      JSON.stringify(docAfter.selection) ===
        JSON.stringify(docBefore.selection),
      `Selection changed after Escape (before=${JSON.stringify(docBefore.selection)}, after=${JSON.stringify(docAfter.selection)})`,
    );
    check(designShaAfter === designShaBefore, "Design file on disk changed");

    const metrics = {
      note: "Rough floor only: GitHub macos-15 runner uses a virtual display without a normal GPU.",
      preloadedInterFonts: preloadedFonts.length,
      missingFontsObserved,
      designSha256Before: designShaBefore,
      designSha256After: designShaAfter,
      documentDirty: docAfter.dirty,
      history: docAfter.history,
      shots: {
        flat: flatShot.analysis,
        open: openShot.analysis,
        rotated: rotatedShot.analysis,
        spread: spreadShot.analysis,
        closed: closedShot.analysis,
      },
      diffs,
      failures,
      open: openStats,
      rotate: rotateStats,
      spread: spreadStats,
    };
    writeFileSync(
      join(out, "explode-metrics.json"),
      JSON.stringify(metrics, null, 2) + "\n",
    );
    if (failures.length > 0) {
      for (const failure of failures)
        console.log(`::error title=Explode layers::${failure}`);
      throw new Error(
        `Explode layers verification failed:\n- ${failures.join("\n- ")}`,
      );
    }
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
run("swiftc", join(import.meta.dirname, "mouse.swift"), "-o", mouseTool);
console.log(run(mouseTool, "selftest"));
requireSpace();
inventory("before");
const watcher = spawn(windowTool, ["watch", join(out, "keychain.txt")], {
  stdio: "inherit",
});
let active;
let allChecksPassed = false;
const appBundleOut = join(tmp, "app-bundle");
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

  // Archive the already-built, verified My FigCraft.app with all required license texts and
  // third-party notices right beside the app (no second build). Only uploaded if the job succeeds.
  await step("package verified My FigCraft.app with notices", () => {
    const appDir = join(first.cwd, "target/My FigCraft.app");
    assert(existsSync(appDir), `Missing app bundle at ${appDir}`);
    const stageRoot = join(tmp, "app-bundle-stage");
    const stageDir = join(stageRoot, "My-FigCraft");
    rmSync(stageRoot, { recursive: true, force: true });
    mkdirSync(stageDir, { recursive: true });
    mkdirSync(appBundleOut, { recursive: true });
    try {
      // Preserve signature, metadata, and symlinks inside the app bundle.
      run("ditto", appDir, join(stageDir, "My FigCraft.app"));
      const patchSha = sha256(
        readFileSync(
          resolve("mods/figcraft/figcraft-explode-layers/changes.patch"),
        ),
      );
      const summary = generateNotices({
        cwd: first.cwd,
        outDir: stageDir,
        platform: "aarch64-apple-darwin",
        rootPackage: "figcraft",
        patchSha,
        summaryPath: join(out, "notices-summary.json"),
      });
      const zipPath = join(appBundleOut, "My-FigCraft.zip");
      run("ditto", "-c", "-k", "--keepParent", stageDir, zipPath);
      const bytes = statSync(zipPath).size;
      const mib = Number((bytes / 1024 ** 2).toFixed(2));
      assert(
        bytes > 1024 * 1024 && bytes <= 400 * 1024 ** 2,
        `Unexpected My-FigCraft.zip size: ${mib} MiB`,
      );
      const digest = sha256(readFileSync(zipPath));
      writeFileSync(
        join(appBundleOut, "My-FigCraft.zip.sha256"),
        `${digest}  My-FigCraft.zip\n`,
      );
      console.log("Packaged My-FigCraft.zip:", {
        bytes,
        mib,
        sha256: digest,
        linkedCrates: summary.totalCrates,
        noticesBytes: summary.noticesBytes,
      });
    } finally {
      rmSync(stageRoot, { recursive: true, force: true });
    }
  });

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
  allChecksPassed = true;
} finally {
  if (!allChecksPassed) {
    rmSync(appBundleOut, { recursive: true, force: true });
  }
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
