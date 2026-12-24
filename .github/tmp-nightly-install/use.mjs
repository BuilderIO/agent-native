// Reopen the installed build with its one mod and the same profile under the runner's offline group.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  readFileSync,
  rmSync,
  statSync,
} from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { stripVTControlCharacters } from "node:util";

import { refused, stopGroup } from "./guarded.mjs";
import { canvas, live } from "./proof.mjs";
import { canvasScene, files, liveScene } from "./scenes.mjs";
import { sandboxed } from "./trust.mjs";
import { dropWatch, endWatch, startWatch, watching } from "./watch.mjs";

const tmp = process.argv[2];
const out = join(tmp, "evidence");
const keychain = join(tmp, "offline-keychain.txt");
const read = (file) => readFileSync(file, "utf8");
const start = Date.now();
let stage = "PROJECT",
  watch,
  server,
  app,
  passed = false;
function report(code) {
  const line = JSON.stringify({ code, seconds: (Date.now() - start) / 1000 });
  console.log(line);
  appendFileSync(join(out, "steps.jsonl"), line + "\n");
}
try {
  assert.equal(process.getgid(), 4321);
  const { cwd, launch, folder, mod } = JSON.parse(
    read(join(tmp, "installed.json")),
  );
  assert([canvas, live].includes(mod));
  const [executablePath, ...args] = launch;
  const state = join(
    homedir(),
    ".agent-native/apps/vscode/.git/agent-native/vscode/extensions/local.workbench-check-1.0.0/state.json",
  );
  rmSync(state);
  watch = startWatch(join(tmp, "window"), keychain);
  let output = "",
    failed = false;
  if (mod === live) {
    // Run the exact script announced by the installer, with Vite from the made-up project.
    server = spawn(
      process.execPath,
      [join(cwd, "scripts/live-component.mjs")],
      {
        cwd: folder,
        detached: true,
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    const inspect = (chunk) => {
      output += chunk;
      if (refused(output)) {
        failed = true;
        server.kill();
      }
    };
    server.stdout.on("data", inspect);
    server.stderr.on("data", inspect);
    for (
      let i = 0;
      i < 300 && !stripVTControlCharacters(output).includes("127.0.0.1:5173");
      i++
    ) {
      assert(!failed && server.exitCode === null && !server.signalCode);
      await delay(100);
    }
    assert(stripVTControlCharacters(output).includes("127.0.0.1:5173"));
  }
  stage = "LAUNCH";
  const { _electron } = createRequire(join(cwd, "package.json"))("playwright");
  app = await _electron.launch({
    executablePath,
    cwd,
    timeout: 90000,
    env: {
      ...process.env,
      VSCODE_DEV: "1",
      VSCODE_CLI: "1",
      VSCODE_SKIP_PRELAUNCH: "1",
      NODE_ENV: "development",
    },
    args: [
      ...args,
      "--skip-sessions-welcome",
      "--disable-extension=vscode.npm",
      "--disable-background-networking",
      "--disable-telemetry",
      folder,
      ...files.map((name) => join(folder, name)),
    ],
  });
  const page = await app.firstWindow({ timeout: 60000 });
  page.setDefaultTimeout(15000);
  const win = await app.browserWindow(page);
  await win.evaluate((w) => {
    w.setBounds({ x: 10, y: 32, width: 1100, height: 760 });
    w.focus();
  });
  await page
    .locator(".monaco-workbench .part.editor")
    .waitFor({ timeout: 60000 });
  assert(await sandboxed(app));
  stage = "SIGNED_OUT";
  for (let i = 0; i < 600 && !existsSync(state); i++) await delay(100);
  assert.deepEqual(JSON.parse(read(state)), {
    canvas: mod === canvas,
    live: mod === live,
    trust: true,
    project: true,
    trusted: true,
    signedOut: true,
  });
  report("SIGNED_OUT_TRUSTED_PROJECT");
  const clean = async () => {
    if (server)
      assert(!failed && server.exitCode === null && !server.signalCode);
    watching(watch);
    assert.equal(
      await page
        .locator(
          ".monaco-dialog-box:visible, .notifications-toasts .notification-toast:visible",
        )
        .count(),
      0,
    );
  };
  for (const [part, key] of [
    ["sidebar", "Meta+b"],
    ["auxiliarybar", "Meta+Alt+b"],
    ["panel", "Meta+j"],
  ]) {
    const pane = page.locator(".part." + part + ":visible");
    if (await pane.count()) {
      await page.keyboard.press(key);
      await pane.waitFor({ state: "hidden" });
    }
  }
  const picture = async (name) => {
    await page.mouse.move(3, 3);
    await clean();
    const editor = page.locator(".part.editor:visible");
    assert(
      !/\/Users\/|\/private\/|@\w+\.|https?:\/\//.test(
        await editor.innerText(),
      ),
    );
    const path = join(out, name + ".png");
    await editor.screenshot({ path, animations: "disabled" });
    assert(statSync(path).size > 0 && statSync(path).size < 3_000_000);
  };
  stage = mod === canvas ? "CANVAS" : "LIVE";
  await (mod === canvas ? canvasScene : liveScene)(page, picture);
  await clean();
  for (const name of files) {
    assert.equal(
      read(join(folder, name)),
      read(join(import.meta.dirname, "sample", name)),
    );
  }
  report(
    mod === canvas
      ? "TWO_TABS_TWO_CARDS_TWO_TABS"
      : "SWELL_1_2_TO_7_2_AND_UNDO",
  );
  passed = true;
} catch {
  report("FAILED_" + stage);
} finally {
  try {
    if (app) await app.close();
  } catch {
    passed = false;
  }
  if (server && (await stopGroup(server.pid)) !== "gone") passed = false;
  // Only once the app and the server are gone.
  try {
    if (passed) await endWatch(watch);
  } catch {
    passed = false;
  }
  dropWatch(watch);
  if (!passed) report("OFFLINE_CHECK_FAILED");
}
process.exitCode = passed ? 0 : 1;
