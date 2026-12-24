import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

export { sleep };
export const tmp = process.env.RUNNER_TEMP;
export const out = join(tmp, "evidence");
export const windowTool = join(tmp, "window");
mkdirSync(out, { recursive: true });

export function run(cwd, command, ...args) {
  // If one command hangs, this names the processes it waits for.
  const watch = spawn(
    "/bin/sh",
    [
      "-c",
      'sleep 420; { date; echo "$1"; ps -axo pid,ppid,etime,stat,command | grep -E "[g]it |[c]li.js"; } >> "$2"',
      "sh",
      args.slice(0, 6).join(" "),
      join(out, "hang.txt"),
    ],
    { stdio: "ignore", detached: true },
  );
  watch.unref();
  try {
    return execFileSync(command, args, {
      cwd,
      encoding: "utf8",
      timeout: 30 * 60 * 1000,
      maxBuffer: 64 * 1024 * 1024,
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
    }).trim();
  } catch (error) {
    throw Error(
      `${args.slice(0, 6).join(" ")} failed: ${String(error.stdout).slice(-1500)} ${String(error.stderr).slice(-1500)}`,
    );
  } finally {
    try {
      process.kill(-watch.pid, "SIGTERM");
    } catch {
      // It already wrote its report and ended.
    }
  }
}

let failures = 0;
export const failed = () => failures;
let shown;
/** One named check. A failure is recorded with a picture, and the next check still runs. */
export async function step(name, work) {
  const start = Date.now();
  let line = "ok    ";
  let note = "";
  try {
    note = (await work()) ?? "";
  } catch (error) {
    failures++;
    line = "FAILED";
    note = String(error.message ?? error).slice(0, 3500);
    if (shown)
      await shown
        .screenshot({ path: join(out, "failed-" + failures + ".png") })
        .catch(() => {});
    if (shown)
      for (let i = 0; i < 3; i++)
        await shown.keyboard.press("Escape").catch(() => {});
  }
  const text = `${line} ${name} (${((Date.now() - start) / 1000).toFixed(1)} s) ${note}`;
  console.log(text);
  appendFileSync(join(out, "checks.txt"), text + "\n");
}

export const themes = {
  dark: "Dark Modern",
  light: "Light Modern",
  "contrast-dark": "Default High Contrast",
  "contrast-light": "Default High Contrast Light",
};

/** Starts the built My Code with its own empty home and settings. */
export async function start({
  cwd,
  binary,
  name,
  folder,
  settings = {},
  size,
}) {
  const home = join(tmp, "profiles", name);
  const profile = join(home, "data");
  mkdirSync(join(profile, "User"), { recursive: true });
  const base = {
    "workbench.colorTheme": themes.dark,
    "window.autoDetectColorScheme": false,
    "window.autoDetectHighContrast": false,
    "workbench.startupEditor": "none",
    "workbench.secondarySideBar.defaultVisibility": "hidden",
    "workbench.tips.enabled": false,
    "workbench.welcomePage.walkthroughs.openOnInstall": false,
    "window.commandCenter": false,
    "window.restoreWindows": "none",
    "files.simpleDialog.enable": true,
    "chat.disableAIFeatures": true,
    "git.autofetch": false,
    "git.openRepositoryInParentFolders": "never",
    "extensions.ignoreRecommendations": true,
    "extensions.autoUpdate": false,
    "extensions.autoCheckUpdates": false,
    "telemetry.telemetryLevel": "off",
    ...settings,
  };
  const save = (more) =>
    writeFileSync(
      join(profile, "User/settings.json"),
      JSON.stringify(Object.assign(base, more), null, 2),
    );
  save({});
  const { _electron } = createRequire(join(cwd, "package.json"))(
    "playwright-core",
  );
  const app = await _electron.launch({
    executablePath: binary,
    cwd,
    env: {
      ...process.env,
      HOME: home,
      CFFIXED_USER_HOME: home,
      GIT_CONFIG_GLOBAL: "/dev/null",
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_TERMINAL_PROMPT: "0",
      GIT_ASKPASS: "",
      VSCODE_DEV: "1",
      NODE_ENV: "development",
      VSCODE_CLI: "1",
      VSCODE_SKIP_PRELAUNCH: "1",
    },
    args: [
      ".",
      "--user-data-dir",
      profile,
      "--extensions-dir",
      join(home, "extensions"),
      "--shared-data-dir",
      join(home, "shared"),
      "--new-window",
      "--skip-welcome",
      "--skip-sessions-welcome",
      "--skip-release-notes",
      "--disable-extension=vscode.vscode-api-tests",
      "--disable-extension=vscode.npm",
      "--disable-updates",
      "--use-mock-keychain",
      "--password-store=basic",
      ...(folder ? [folder] : []),
    ],
  });
  const page = await app.firstWindow({ timeout: 90000 });
  shown = page;
  page.setDefaultTimeout(15000);
  await page
    .locator(".monaco-workbench .part.editor")
    .waitFor({ timeout: 90000 });
  const win = await app.browserWindow(page);
  await win.evaluate(
    (w, s) => {
      w.setBounds({ x: 10, y: 32, ...s });
      w.focus();
    },
    size ?? { width: 1280, height: 800 },
  );
  await sleep(5000);
  const bounds = await win.evaluate((w) => w.getBounds());
  const close = async () => {
    shown = undefined;
    await Promise.race([app.close(), sleep(20000)]);
  };
  return { app, page, bounds, home, profile, save, close, ...actions(page) };
}

function actions(page) {
  const quick = page.locator(".quick-input-widget:visible");
  const input = quick.locator("input:visible").first();
  const toasts = page.locator(".notification-toast:visible");
  async function command(title) {
    await page.keyboard.press("Meta+Shift+p");
    await input.fill(">" + title);
    await quick
      .locator(".quick-input-list .monaco-list-row")
      .filter({ hasText: title })
      .first()
      .click();
  }
  const clear = async () => {
    await command("Notifications: Clear All Notifications");
    await sleep(300);
  };
  return {
    quick,
    input,
    command,
    clear,
    rows: quick.locator(".quick-input-list .monaco-list-row"),
    shot: (name) => page.screenshot({ path: join(out, name + ".png") }),
    /** Answers the two questions of a "Compare Two Revisions" command. */
    async compare(title, from, to) {
      await command(title);
      for (const [prompt, text] of [
        [/Compare from|Original branch/, from],
        [/Compare to|Modified branch/, to],
      ]) {
        await quick.filter({ hasText: prompt }).waitFor();
        await input.fill(text);
        await page.keyboard.press("Enter");
      }
      await page
        .locator(".multiDiffEntry:visible")
        .first()
        .waitFor({ timeout: 90000 });
    },
    /** The exact text of the next message, then clears it. */
    async message(expected, name) {
      const toast = toasts.filter({ hasText: expected }).first();
      await toast.waitFor({ timeout: 60000 });
      const text = (
        await toast.locator(".notification-list-item-message").innerText()
      ).trim();
      if (name) await page.screenshot({ path: join(out, name + ".png") });
      assert.equal(
        await page.locator(".monaco-dialog-box:visible").count(),
        0,
        "A dialog opened",
      );
      await clear();
      return text;
    },
  };
}

/** Lines a person can really see, not those of editors kept outside the view. */
export const visibleLines = (page, scope) =>
  page.evaluate((scope) => {
    const seen = [];
    for (const line of document.querySelectorAll(scope + " .view-line")) {
      const text = line.firstElementChild?.getBoundingClientRect();
      if (!text?.height) continue;
      const hit = document.elementFromPoint(
        text.x + Math.min(6, text.width / 2),
        text.y + text.height / 2,
      );
      if (hit?.closest(".view-line") === line)
        seen.push({
          text: line.textContent.replaceAll("\u00a0", " "),
          y: text.y,
        });
    }
    return seen.sort((a, b) => a.y - b.y).map((l) => l.text);
  }, scope);

/** Clicks one word of a visible line, at the place where it is drawn. */
export async function clickWord(page, scope, lineText, word) {
  const at = await page.evaluate(
    ([scope, lineText, word]) => {
      for (const line of document.querySelectorAll(scope + " .view-line")) {
        if (!line.textContent.replaceAll("\u00a0", " ").includes(lineText))
          continue;
        const walk = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
        for (let node = walk.nextNode(); node; node = walk.nextNode()) {
          const from = node.data.indexOf(word);
          if (from < 0) continue;
          const range = document.createRange();
          range.setStart(node, from);
          range.setEnd(node, from + word.length);
          const r = range.getBoundingClientRect();
          const x = r.x + r.width / 2;
          const y = r.y + r.height / 2;
          if (document.elementFromPoint(x, y)?.closest(".view-line") === line)
            return { x, y };
        }
      }
    },
    [scope, lineText, word],
  );
  assert(at, `"${word}" in "${lineText}" is not in view`);
  await page.mouse.move(at.x, at.y, { steps: 4 });
  await page.mouse.click(at.x, at.y);
}

/**
 * Scrolls by exact pixels at the pointer. Every wheel turn from the test driver
 * counts as one full notch in this app, whatever its distance.
 */
export const wheel = (page, x, y, distance) =>
  page.evaluate(
    ([x, y, distance]) => {
      document.elementFromPoint(x, y).dispatchEvent(
        new WheelEvent("wheel", {
          bubbles: true,
          cancelable: true,
          composed: true,
          clientX: x,
          clientY: y,
          deltaY: distance,
          // The app counts 120 of these as 50 pixels.
          wheelDeltaY: Math.round((-distance * 120) / 50),
        }),
      );
    },
    [x, y, distance],
  );

/** Scrolls up in steps until nothing changes any more. */
export async function toTop(page) {
  let before = "";
  let same = 0;
  for (let i = 0; i < 400 && same < 3; i++) {
    await page.mouse.wheel(0, -900);
    await sleep(80);
    const now = (await visibleLines(page, ".multiDiffEntry")).join("\n");
    same = now === before ? same + 1 : 0;
    before = now;
  }
}

/** Scrolls through the whole comparison and returns every line a person can see on the way. */
export async function readAll(page) {
  const box = await page
    .locator(
      ".multi-diff-editor-body:visible, .monaco-component.multiDiffEditor:visible",
    )
    .first()
    .boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await toTop(page);
  const seen = new Set();
  let before = "";
  let same = 0;
  for (let i = 0; i < 400; i++) {
    const lines = await visibleLines(page, ".multiDiffEntry");
    lines.forEach((line) => seen.add(line.trim()));
    const now = lines.join("\n");
    // One equal picture can be a scroll that isn't drawn yet.
    same = now === before ? same + 1 : 0;
    if (same === 4) break;
    before = now;
    await page.mouse.wheel(0, 260);
    await sleep(120);
  }
  await toTop(page);
  return [...seen];
}
export async function until(work, what, tries = 100) {
  for (let i = 0; i < tries; i++) {
    if (await work()) return;
    await sleep(100);
  }
  throw Error("Never happened: " + what);
}
/** A public repository with only the two commits that are compared. */
export function publicRepo(name, from, to, paths) {
  const root = join(tmp, "work", name);
  mkdirSync(root, { recursive: true });
  const git = (...args) => run(root, "git", ...args);
  git("init", "-q", "-b", "main");
  git("remote", "add", "origin", "https://github.com/microsoft/vscode.git");
  git("fetch", "-q", "--depth", "1", "--no-tags", "origin", from, to);
  git("update-ref", "refs/heads/before", from);
  git("sparse-checkout", "set", "--no-cone", ...paths);
  git("checkout", "-q", "-b", "after", to);
  return root;
}
/** A small repository with one commit for every step. */
export function repo(name, ...steps) {
  const root = join(tmp, "work", name);
  mkdirSync(root, { recursive: true });
  const git = (...args) => run(root, "git", ...args);
  git("init", "-q", "-b", "main");
  for (const [branch, files] of steps) {
    if (branch !== "main") git("switch", "-qc", branch, "main");
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(join(root, path, ".."), { recursive: true });
      writeFileSync(join(root, path), text);
    }
    git("add", "-A");
    git("commit", "-qm", branch);
  }
  return { root, git };
}
