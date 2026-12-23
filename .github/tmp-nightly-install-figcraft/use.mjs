// Runs inside the offline group. No control server, sign-in, input permission request or desktop capture.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import {
  appendFileSync,
  readFileSync,
  writeFileSync,
  copyFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { design, flat, restored, separated } from "./design.mjs";
import { decodePng } from "./png.mjs";

const tmp = process.argv[2],
  out = join(tmp, "evidence");
const helper = join(tmp, "window");
const keychain = join(tmp, "ui-keychain.txt");
const run = (cmd, ...args) =>
  execFileSync(cmd, args, {
    cwd: tmp,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 15000,
  }).trim();
const start = Date.now();
function report(code, facts = {}) {
  const line = JSON.stringify({
    code,
    seconds: (Date.now() - start) / 1000,
    ...facts,
  });
  console.log(line);
  appendFileSync(join(out, "steps.jsonl"), line + "\n");
}
let stage = "ACCESS";
async function exercise() {
  const access = run(helper, "access");
  if (access === "NO_SCREEN_ACCESS" || access === "NO_KEYBOARD_ACCESS") {
    report(access);
    return false;
  }
  assert.equal(access, "OK");
  stage = "PROJECT";
  const { binary, commit } = JSON.parse(
    readFileSync(join(tmp, "installed.json"), "utf8"),
  );
  assert.match(commit, /^[a-f0-9]{40}$/);
  assert.equal(
    binary,
    join(
      homedir(),
      ".agent-native/apps/figcraft/.git/agent-native/launch",
      commit,
      "target/My FigCraft.app/Contents/MacOS/My FigCraft",
    ),
  );
  const file = join(tmp, "Prism.figcraft");
  writeFileSync(join(tmp, "document.json"), JSON.stringify(design()));
  run("/usr/bin/zip", "-q", "-X", file, "document.json");
  const original = readFileSync(file);
  const watcher = spawn(helper, ["watch", keychain], { stdio: "ignore" });
  const app = spawn(binary, ["--fresh", file], { cwd: tmp, stdio: "ignore" });
  let verified = false;
  const command = (op, ...args) => run(helper, op, String(app.pid), ...args);
  const healthy = () => {
    assert(app.exitCode === null && !app.signalCode);
    assert(watcher.exitCode === null && !watcher.signalCode);
    assert.equal(readFileSync(keychain, "utf8"), "clear");
  };
  try {
    stage = "WINDOW";
    let id;
    for (let i = 0; i < 60 && !id; i++) {
      await delay(500);
      healthy();
      try {
        id = command("window");
      } catch {
        /* AppKit registration can lag the process. */
      }
    }
    assert.match(id, /^\d+$/);
    const size = command("front", id);
    const [width, height] = size.split(" ").map(Number);
    assert(width >= 900 && height >= 540);
    const capture = () => {
      healthy();
      assert.equal(command("check", id), size);
      const source = join(tmp, "window.png"),
        canvas = join(tmp, "canvas.png");
      run("/usr/sbin/screencapture", "-x", "-o", "-l", id, source);
      assert.equal(command("check", id), size);
      const { w, h } = decodePng(readFileSync(source));
      const scale = w / width;
      assert([1, 2].includes(scale) && h === height * scale);
      // The default FigCraft panels occupy 296 and 240 points on the recorded Mac.
      // Keep only the center of this single window, with neither title bar nor account controls.
      run(
        "/usr/bin/sips",
        "-c",
        String(h - 48 * scale),
        String(w - 552 * scale),
        "--cropOffset",
        String(48 * scale),
        String(304 * scale),
        source,
        "--out",
        canvas,
      );
      const bytes = readFileSync(canvas);
      assert(bytes.length < 3_000_000);
      const image = decodePng(bytes);
      assert.equal(image.w, w - 552 * scale);
      assert.equal(image.h, h - 48 * scale);
      return image;
    };
    // Wait for the existing render, never repeat a shortcut or refit after closing.
    async function settled(check) {
      for (let i = 0; i < 16; i++) {
        await delay(500);
        const image = capture();
        try {
          check(image);
          return image;
        } catch (error) {
          if (error.code !== "ERR_ASSERTION" || i === 15) throw error;
        }
      }
    }
    await delay(2500);
    healthy();
    command("fit", id);
    stage = "FLAT";
    await delay(1000);
    const before = await settled(flat);
    stage = "EXPLODE";
    command("toggle", id);
    await delay(2200);
    const open = await settled(separated);
    report("FIVE_VISIBLE_LAYERS", separated(open));
    copyFileSync(join(tmp, "canvas.png"), join(out, "exploded.png"));
    stage = "RESTORE";
    command("toggle", id);
    await delay(2000);
    await settled((image) => restored(before, image));
    await delay(500);
    restored(before, capture());
    copyFileSync(join(tmp, "canvas.png"), join(out, "flat-again.png"));
    healthy();
    verified = true;
  } catch (error) {
    // Still exercise public removal after a visual mismatch, only if all safety checks hold.
    if (
      error.code !== "ERR_ASSERTION" ||
      !["FLAT", "EXPLODE", "RESTORE"].includes(stage)
    )
      throw error;
    healthy();
    report("MISMATCH_" + stage);
  } finally {
    try {
      const closed = once(app, "exit");
      if (app.exitCode === null && !app.signalCode) {
        command("quit");
        await Promise.race([closed, delay(15000, null, { ref: false })]);
      }
      assert(app.exitCode === 0 && !app.signalCode);
      assert(
        watcher.exitCode === null &&
          !watcher.signalCode &&
          readFileSync(keychain, "utf8") === "clear",
      );
    } finally {
      // On uncertain cleanup, the offline supervisor reaps its group before releasing the rule.
      if (app.exitCode === null && !app.signalCode) app.unref();
      if (watcher.exitCode === null && !watcher.signalCode) {
        const stopped = once(watcher, "exit");
        watcher.kill();
        await stopped;
      }
    }
  }
  assert(readFileSync(file).equals(original));
  if (verified) report("FLAT_PIXELS_AND_FILE_UNCHANGED");
  return verified;
}

try {
  assert.equal(process.getgid(), 4321);
  const verified = await exercise();
  // A refused permission still allows the CLI removal check. It cannot count as a pass.
  writeFileSync(join(tmp, "ui-result"), verified ? "verified" : "unverified");
} catch {
  report("FAILED_" + stage);
  process.exitCode = 1;
}
