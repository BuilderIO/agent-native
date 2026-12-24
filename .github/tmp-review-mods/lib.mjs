import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

export { sleep };
export const tmp = process.env.RUNNER_TEMP;
export const out = join(tmp, "evidence");
export const windowTool = join(tmp, "window");
mkdirSync(out, { recursive: true });

export function run(cwd, command, ...args) {
  try {
    return execFileSync(command, args, {
      cwd,
      stdio: "pipe",
      encoding: "utf8",
      timeout: 15 * 60 * 1000,
      maxBuffer: 64 * 1024 * 1024,
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
    }).trim();
  } catch (error) {
    const status = /(?:HTTP(?:\/\S+)?\s+|error:\s*)(401|403|429)\b/i.exec(
      String(error.stderr) + String(error.stdout),
    );
    throw Error(status ? "HTTP " + status[1] : "command failed");
  }
}

let failures = 0;
export const failed = () => failures;
let shown;
/** One named check. A failure is recorded with a picture, and the next check still runs. */
export async function step(name, work) {
  console.log("start", name);
  const start = Date.now();
  let line = "ok    ";
  let note = "";
  try {
    note = (await work()) ?? "";
  } catch (error) {
    failures++;
    line = "FAILED";
    note = /^(HTTP |GitHub returned |GitHub answered )\d{3}$/.test(
      error.message,
    )
      ? error.message
      : error.name === "TimeoutError"
        ? "timeout"
        : "failed";
    if (/401|403|429/.test(note)) writeFileSync(join(tmp, "stop"), "");
  }
  const text = `${line} ${name} (${((Date.now() - start) / 1000).toFixed(1)} s) ${note}`;
  console.log(text);
  appendFileSync(join(out, "checks.txt"), text + "\n");
  if (existsSync(join(tmp, "stop"))) process.exit(1);
}

/** Waits for GitHub's hourly reset when this Mac's shared address has few signed-out requests left. */
export async function allowance(wanted) {
  for (let i = 0; i < 4; i++) {
    const response = await fetch("https://api.github.com/rate_limit");
    if (!response.ok) throw Error(`GitHub answered ${response.status}`);
    const { remaining, limit, reset } = (await response.json()).resources.core;
    const text = `${remaining} of ${limit} requests left, reset ${new Date(reset * 1000).toISOString()}`;
    console.log("GitHub:", text);
    if (remaining >= wanted) return text;
    await sleep(Math.max(0, reset * 1000 - Date.now()) + 15000);
  }
  throw Error("Too few signed-out GitHub requests left");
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
  await page.evaluate(() => {
    globalThis.seenMessages = [];
    new MutationObserver(() => {
      for (const e of document.querySelectorAll(
        ".notification-toast .notification-list-item-message",
      ))
        if (e.innerText && globalThis.seenMessages.at(-1) !== e.innerText)
          globalThis.seenMessages.push(e.innerText);
    }).observe(document.body, { childList: true, subtree: true });
  });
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
    async ask(title, text) {
      await command(title);
      // The Command Palette can still be closing.
      await quick.locator('input[placeholder*="main..HEAD"]').waitFor();
      await input.fill(text);
      await page.keyboard.press("Enter");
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

/** Writes and saves a note through the gutter of an editor. */
export async function note(page, editor, line, text) {
  const row = editor.locator(".view-line").nth(line);
  const box = await row.boundingBox();
  await page.mouse.move(box.x + 40, box.y + box.height / 2, { steps: 4 });
  const glyph = editor
    .locator(
      ".comment-range-glyph.line-hover, .comment-diff-added.line-hover, .comment-range-glyph",
    )
    .first();
  await sleep(500);
  const glyphs = await editor
    .locator(".comment-range-glyph")
    .evaluateAll((all) =>
      all
        .map((e) => e.getBoundingClientRect())
        .map(({ x, y, width, height }) => ({ x, y, width, height })),
    );
  const near =
    glyphs.find((g) => Math.abs(g.y - box.y) < g.height / 2 + 2) ??
    (await glyph.boundingBox());
  assert(near, "No place for a note in the gutter");
  await page.mouse.move(near.x + near.width / 2, near.y + near.height / 2, {
    steps: 4,
  });
  await page.mouse.click(near.x + near.width / 2, near.y + near.height / 2);
  const widget = page.locator(".review-widget:visible").first();
  await widget.waitFor();
  await widget.locator(".monaco-editor").first().click();
  await page.keyboard.type(text, { delay: 15 });
  await widget.getByRole("button", { name: "Save Local Note" }).click();
  await widget.locator(".comment-body").filter({ hasText: text }).waitFor();
}

/** A small stack of branches with a rename, a deletion, a new file and a binary file. */
export function fixture(root) {
  mkdirSync(join(root, "src/ui"), { recursive: true });
  const git = (...args) =>
    run(
      root,
      "git",
      "-c",
      "user.name=Fixture",
      "-c",
      "user.email=fixture@example.com",
      "-c",
      "commit.gpgsign=false",
      ...args,
    );
  const put = (path, text) => writeFileSync(join(root, path), text);
  const commit = (title) => {
    git("add", "-A");
    git("commit", "-qm", title);
    return git("rev-parse", "HEAD");
  };
  git("init", "-q", "-b", "main");
  put(
    "src/parser.ts",
    `export function parse(text: string): string[] {\n\tconst words = text.split(' ');\n\treturn words;\n}\n\nexport function count(text: string): number {\n\treturn parse(text).length;\n}\n`,
  );
  put(
    "src/format.ts",
    `export function format(words: string[]): string {\n\treturn words.join(' ');\n}\n`,
  );
  put(
    "src/ui/list.ts",
    `export const list = (words: string[]) => words.map(word => '- ' + word);\n`,
  );
  put(
    "src/old name.ts",
    `export const first = 1;\nexport const second = 2;\nexport const third = 3;\n`,
  );
  put("notes.md", "# Notes\n\nTo do.\n");
  put("icon.bin", Buffer.from([0, 1, 2, 255, 0]));
  const main = commit("Start");
  git("switch", "-qc", "parser");
  put(
    "src/parser.ts",
    `export function readToken(text: string): string {\n\treturn text.trim();\n}\n\nexport function parse(text: string): string[] {\n\tconst words = readToken(text).split(' ');\n\treturn words;\n}\n\nexport function count(text: string): number {\n\treturn parse(text).length;\n}\n`,
  );
  const parser = commit("Trim tokens before parsing");
  git("switch", "-qc", "formatter");
  put(
    "src/parser.ts",
    `export function readToken(text: string): string {\n\treturn text.trim();\n}\n\nexport function parse(text: string): string[] {\n\tconst words = readToken(text).split(/\\s+/);\n\treturn words;\n}\n\nexport function count(text: string): number {\n\treturn parse(text).length;\n}\n`,
  );
  put(
    "src/format.ts",
    `import { readToken } from './parser.js';\n\nexport function format(words: string[]): string {\n\treturn words.map(readToken).join(' ');\n}\n`,
  );
  const formatter = commit("Split on any white space");
  git("switch", "-qc", "ui");
  put(
    "src/ui/list.ts",
    `import { readToken } from '../parser.js';\n\nexport const list = (words: string[]) => words.map(word => '* ' + readToken(word));\n`,
  );
  put(
    "src/ui/row.ts",
    `export const row = (word: string) => '<li>' + word + '</li>';\n`,
  );
  put("icon.bin", Buffer.from([0, 9, 9, 255, 0]));
  git("mv", "src/old name.ts", "src/new name.ts");
  git("rm", "-q", "notes.md");
  const ui = commit("Show a list");
  return { root, git, main, parser, formatter, ui };
}
