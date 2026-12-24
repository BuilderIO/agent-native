// Opens My Code signed out with a made-up project and follows the look through light, dark and high contrast themes.
// Runs only inside the offline firewall group on a disposable GitHub Mac. The chats go to an offline stand-in, never to an
// account. The public log gets fixed names, numbers and yes or no, each line with the patch it is about. Everything written
// here stays on the runner: stage.mjs later picks the named pictures of a part that passed.
// The workflow says which parts run. A part with an `after` needs that one to have passed. `unit` has a workflow of its own:
//   unit:     types, unit tests, and the new tests with the old rule put back
//   looks:      every kind of theme in both windows, by the Mac's setting too, the setting off and on, and the Settings page.
//               Nothing is sent here, so a chat that fails can't take these results along.
//   chat:       both windows with a chat, a typed draft and every kind of theme. The setting off and on.
//   plain:      the starts in light and high contrast without the mod, to compare with
//   plain-chat: the same steps of a first chat without the mod, in Solarized Light
//   old:        the patch before this fix. The same check of the texts must fail there. Its buttons for the branch.
//   windows:    a start in light, a draft while the Mac switches, Start Over, inline edit, changed files, and a light theme from
//               an extension
//   themes:     buttons for the branch, Quiet Light and Solarized Light. Its numbers for Solarized Light come from `plain-chat`.
//   levels:     every permission level that can be chosen here, with the session controls hidden, before and after the chat was closed
//   levels-before: the same steps with the patch before that fix, where the row must be missing
// A wrong number, or a state that doesn't come while the app is well, ends red but lets the other cases of its part measure, without
// another picture. Anything else ends the part there: a dialog or notice, a crash, no answer, an unproven step or cleanup.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import standIn from "../tmp-chat-standin/standin.cjs";
import { sandboxed, trustOnly } from "../tmp-chat-standin/trust.ts";
import { judge, painted } from "./contrast.mjs";
import { IdentityError, plainGit, verifySource } from "./identity.mjs";
import { barButtons, layout, panelButton } from "./layout.mjs";
import { size } from "./media.mjs";
import * as inPage from "./page.mjs";
import { makeProject, reviewChanges } from "./project.mjs";
import { isTheOne, standInFile, unknownQuestions } from "./questions.mjs";
import { read } from "./report.mjs";
import { Stop, awaitAnswer, compare, lineOf, reasonOf, runCases, until } from "./runner.mjs";
import { buttonChanges, caught, exactly, noWeaker, onlyThese, settingsRight } from "./verdict.mjs";

const [phase, srcArg, outArg, patchArg, oldArg] = process.argv.slice(2);
const src = fs.realpathSync(srcArg);
const out = fs.realpathSync(outArg);
const { mod, vscode } = JSON.parse(fs.readFileSync(join(import.meta.dirname, "../tmp-chat-local-model/config.json"), "utf8"));
/** What can be in the folder with the source. The new patch is there after the build. */
const versions = {
  new: { patch: resolve(patchArg), sha: mod.patchSha256 },
  old: { patch: resolve(oldArg), sha: "46b9442fa6fdb2e70248561bbde4e3f397b435f7511bd770e2d3e55639220182" },
  before: { patch: join(import.meta.dirname, "before.patch"), sha: "f7fc91eea24591af28572ee6566c9cc74aa680ac1d1edc65050e08d61a47f4ce" },
  none: { sha: "none" },
};
const program = join(src, ".build/electron/My Code.app/Contents/MacOS/My Code");
const editorRoot = ".monaco-workbench:not(.agent-sessions-workbench)";
const agentsRoot = ".monaco-workbench.agent-sessions-workbench";
const pane = ".part.auxiliarybar";
const themes = {
  dark: { setting: undefined, name: "vs-dark" },
  light: { setting: "Light 2026", name: "vs" },
  "hc-dark": { setting: "Default High Contrast", name: "hc-black" },
  "hc-light": { setting: "Default High Contrast Light", name: "hc-light" },
  quiet: { setting: "Quiet Light", name: "vs" },
  solarized: { setting: "Solarized Light", name: "vs" },
  paper: { setting: "Quiet Paper", name: "vs" },
};
const choice = "workbench.agentWorkbench";
const { prompts, answer } = standIn;

let app;
let profile;
let caseName = "";
let stage = "START";
let failed = false;
let ended = false;
let version = "new";

const log = (code, fields = {}) => console.log(JSON.stringify({ code, ...fields, patch: versions[version].sha.slice(0, 12) }));
const check = (name, ok, fields = {}) => {
  if (!ok) failed = true;
  log("CHECK", { case: caseName, name, ok: !!ok, ...fields });
  return !!ok;
};
const save = (name, value) => fs.writeFileSync(join(out, name + ".json"), JSON.stringify(value), { flag: "wx" });
const saved = (name) => {
  try {
    return JSON.parse(fs.readFileSync(join(out, name + ".json"), "utf8"));
  } catch {}
};
const write = (file, value) => {
  fs.mkdirSync(dirname(file), { recursive: true });
  fs.writeFileSync(file, value, { flag: "wx" });
};

/** The source must be VS Code's pinned one with exactly this patch, or without any. */
function verifyBuild() {
  stage = "BUILD_IDENTITY";
  const { patch, sha } = versions[version];
  verifySource({ src, commit: vscode.commit, patch, sha, index: join(out, "verify-index"), product: vscode.productIdentity });
  for (const file of ["workbench/workbench.common.main.js", "sessions/sessions.common.main.js"])
    assert.equal(fs.readFileSync(join(src, "out/vs", file), "utf8").includes("/contrib/skin/"), !!patch);
  // The old patch doesn't have the person's own setting.
  const skin = join(src, "out/vs/workbench/contrib/skin/common/skin.js");
  if (patch) assert.equal(fs.readFileSync(skin, "utf8").includes(choice), version !== "old");
  log("BUILD_IS", { phase, version, sha256: sha });
}
/** Behind the firewall like everything here. Only the client's changed files are compiled. */
const rebuild = () =>
  execFileSync(process.execPath, ["build/next/build-fast.ts", "--client-only"], { cwd: src, stdio: "ignore", timeout: 10 * 60_000 });
/** Takes one patch out of the source and puts another one in. */
function change(to) {
  const mark = join(out, "version");
  version = fs.existsSync(mark) ? fs.readFileSync(mark, "utf8") : "new";
  assert(Object.hasOwn(versions, version));
  if (to === version) return;
  stage = "CHANGE_PATCH";
  const start = Date.now();
  const apply = (...args) =>
    execFileSync("/usr/bin/git", ["apply", ...args], { cwd: src, stdio: "ignore", env: { PATH: "/usr/bin:/bin", ...plainGit } });
  if (versions[version].patch) apply("--reverse", versions[version].patch);
  if (versions[to].patch) apply(versions[to].patch);
  fs.writeFileSync(mark, to);
  version = to;
  rebuild();
  log("PATCH_CHANGED", { to, seconds: Math.round((Date.now() - start) / 1000) });
}

/** A light theme as a person might have installed it. It says nothing about most colors, so VS Code fills those in. */
function addTheme(dir) {
  const at = join(dir, "local.quiet-paper-1.0.0");
  write(
    join(at, "package.json"),
    JSON.stringify({
      name: "quiet-paper",
      publisher: "local",
      version: "1.0.0",
      engines: { vscode: "^1.100.0" },
      contributes: { themes: [{ id: "Quiet Paper", label: "Quiet Paper", uiTheme: "vs", path: "./paper.json" }] },
    }),
  );
  write(
    join(at, "paper.json"),
    JSON.stringify({ name: "Quiet Paper", type: "light", colors: { "editor.background": "#fbfaf5", "editor.foreground": "#2b2b2b" }, tokenColors: [] }),
  );
}

/**
 * `agents: false` hides both agents, as in the Store pictures. `chat` adds the offline stand-in for Codex, `claude` the one for
 * Claude. `extra` goes into the settings of the Agents window only.
 */
function makeProfile({ theme = "dark", agents = true, chat = false, claude = false, git = !chat, settings: more = {}, extra = {} }) {
  const root = fs.realpathSync(fs.mkdtempSync("/tmp/cs-"));
  const work = join(root, "tide-clock");
  const home = join(root, "home");
  for (const dir of [home, join(root, "tmp")]) fs.mkdirSync(dir);
  makeProject(work, git);
  const settings = {
    // Nothing is written for the look. It has to be on by itself.
    "workbench.colorTheme": themes[theme].setting,
    "workbench.startupEditor": "none",
    "workbench.enableExperiments": false,
    "window.restoreWindows": "none",
    "window.menuStyle": "custom", // A page picture can't show a macOS menu.
    "telemetry.telemetryLevel": "off",
    "update.mode": "none",
    "extensions.autoCheckUpdates": false,
    "extensions.autoUpdate": false,
    "extensions.ignoreRecommendations": true,
    "chat.remoteAgentHostsEnabled": false,
    "chat.mcp.access": "none",
    "git.autofetch": false,
    "git.openRepositoryInParentFolders": "never",
    ...more,
  };
  const env = {
    HOME: home,
    CFFIXED_USER_HOME: home,
    TMPDIR: join(root, "tmp"),
    PATH: dirname(process.execPath) + ":/usr/bin:/bin:/usr/sbin:/sbin",
    USER: "demo",
    LOGNAME: "demo",
    LANG: "en_US.UTF-8",
    XDG_CONFIG_HOME: join(home, ".config"),
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_TERMINAL_PROMPT: "0",
    NODE_ENV: "development",
    VSCODE_DEV: "1",
    VSCODE_CLI: "1",
    VSCODE_SKIP_PRELAUNCH: "1",
  };
  if (!agents) settings["chat.agentHost.claudeAgent.enabled"] = settings["chat.agentHost.codexAgent.enabled"] = false;
  if (chat) {
    const sdk = join(root, "sdk");
    const empty = join(root, "empty");
    fs.mkdirSync(empty);
    write(join(root, "audit/fixture"), "");
    const bin = join(sdk, "node_modules/@openai/codex-darwin-arm64/vendor/aarch64-apple-darwin/bin/codex");
    write(bin, fs.readFileSync(standInFile));
    fs.chmodSync(bin, 0o700);
    // Whether Claude and Codex are on isn't written, because that has to hold by itself in every theme.
    Object.assign(settings, {
      "chat.agentHost.codexAgent.sdkRoot": sdk,
      "chat.agentHost.codexAgent.codexHome": empty,
      "chat.agentHost.byokModels.enabled": false,
      "chat.notifyWindowOnConfirmation": "off",
      "chat.notifyWindowOnResponseReceived": "off",
    });
    Object.assign(env, { CODEX_HOME: empty, VSCODE_AGENT_HOST_CODEX_SDK_ROOT: sdk });
    if (claude) {
      const own = join(root, "claude-sdk");
      write(join(own, "node_modules/@anthropic-ai/claude-agent-sdk/sdk.mjs"), fs.readFileSync(join(import.meta.dirname, "claude-sdk.mjs")));
      env.VSCODE_AGENT_HOST_CLAUDE_SDK_ROOT = own;
    }
  }
  const stores = [
    { file: join(root, "data/User/settings.json"), extra: {} },
    { file: join(root, "agents-data/User/settings.json"), extra },
  ];
  for (const store of stores) write(store.file, JSON.stringify({ ...settings, ...store.extra }, null, 2));
  if (theme === "paper") for (const dir of ["extensions", "agents-ext"]) addTheme(join(root, dir));
  trustOnly(join(root, "shared"), work);
  return { root, work, env, settings, stores };
}
/** Changes a setting the way the Settings editor does: in the file, while the app runs. */
function setSetting(name, value) {
  profile.settings[name] = value; // Nothing is written for undefined, so that brings the default back.
  for (const { file, extra } of profile.stores) {
    fs.writeFileSync(file + ".next", JSON.stringify({ ...profile.settings, ...extra }, null, 2));
    fs.renameSync(file + ".next", file);
  }
}

async function findWindow(selector, known = []) {
  const page = await until(async () => {
    for (const w of app.windows()) if (!known.includes(w) && (await w.locator(selector).isVisible())) return w;
  }, 90_000);
  page.setDefaultTimeout(15_000);
  return page;
}
async function sizeWindow(page) {
  const { x, y } = await app.evaluate(({ screen }) => screen.getPrimaryDisplay().workArea);
  const window = await app.browserWindow(page);
  await window.evaluate((w, bounds) => w.setBounds(bounds), { x, y, ...size });
  const inner = () => page.evaluate(() => [innerWidth, innerHeight]);
  const right = async () => {
    const now = await inner();
    return now[0] === size.width && now[1] === size.height && now;
  };
  const actual = await until(right, 5000).catch(inner);
  check("window_size", actual[0] === size.width && actual[1] === size.height, { width: actual[0], height: actual[1] });
}
/** Without options it opens the same profile again. */
async function launch(options) {
  stage = "PROFILE";
  if (options) profile = makeProfile(options);
  profile.agents = undefined;
  const { root, work, env } = profile;
  const { _electron } = createRequire(join(src, "package.json"))("playwright");
  stage = "LAUNCH";
  app = await _electron.launch({
    executablePath: program,
    cwd: src,
    env,
    timeout: 90_000,
    args: [
      src,
      ...["--user-data-dir", join(root, "data"), "--extensions-dir", join(root, "extensions")],
      ...["--agents-user-data-dir", join(root, "agents-data"), "--agents-extensions-dir", join(root, "agents-ext")],
      ...["--shared-data-dir", join(root, "shared"), "--agent-plugins-dir", join(root, "plugins")],
      "--use-mock-keychain",
      "--password-store=basic",
      "--use-inmemory-secretstorage",
      "--disable-crash-reporter",
      "--disable-background-networking",
      "--disable-updates",
      "--disable-telemetry",
      "--skip-welcome",
      "--skip-release-notes",
      "--skip-sessions-welcome",
      ...["--log", "off"],
      "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1",
      ...[
        "vscode.vscode-api-tests",
        "github.copilot",
        "github.copilot-chat",
        "vscode.github-authentication",
        "vscode.microsoft-authentication",
        "vscode.github",
      ].map((id) => "--disable-extension=" + id),
      work,
      join(work, "src/tide.ts"),
    ],
  });
  await app.context().addInitScript(inPage.watchForLook);
  stage = "WINDOW";
  const page = await findWindow(editorRoot);
  stage = "SANDBOX";
  assert(await sandboxed(app));
  await sizeWindow(page);
  stage = "EDITOR";
  await page.locator(".part.editor .view-line").filter({ hasText: "readTide" }).first().waitFor({ timeout: 60_000 });
  await page.locator(".explorer-folders-view .monaco-list-row").filter({ hasText: "README.md" }).waitFor({ timeout: 30_000 });
  await settle(page);
  return page;
}
/** Waits until the page looks the same for two seconds. The mouse rests at the top, or where it is. */
async function settle(page, move = true) {
  if (move) await page.mouse.move(size.width / 2, 3);
  let last = "";
  let same = 0;
  for (const end = Date.now() + 25_000; same < 4 && Date.now() < end; ) {
    await delay(500);
    const now = JSON.stringify(await page.evaluate(inPage.describe));
    same = now === last ? same + 1 : 0;
    last = now;
  }
  return same >= 4;
}

/** Stops unless this is one of the launched app's windows, on the made-up project, with no prompt or notice on it. */
async function quiet(page) {
  const open = app.windows();
  const seen = await page.evaluate(inPage.notices, prompts.first);
  const ours =
    open.includes(page) && open.length === (profile.agents ? 2 : 1) && seen.window === (page === profile.agents ? "agents" : "editor");
  if (ours && seen.fixture && !seen.count) return;
  log("NOT_QUIET", { case: caseName, stage, ours, fixture: seen.fixture, notices: seen.count });
  throw new Stop("NOT_QUIET");
}
/** One picture of the page. It leaves the runner only when the whole part passed, so there is none after a failed check. */
async function shot(page, name, move = true) {
  if (failed) return log("NO_PICTURE", { case: caseName, name });
  stage = "PICTURE";
  await page.bringToFront();
  const still = await settle(page, move);
  await quiet(page);
  await page.screenshot({ path: join(out, name + ".png") });
  await quiet(page);
  log("PICTURE", { case: caseName, name, still });
}

async function palette(page, title) {
  await quiet(page);
  await page.keyboard.press("Meta+Shift+p");
  await page.locator(".quick-input-widget input:visible").first().fill(">" + title);
  await page.locator(".quick-input-list .monaco-list-row:visible").filter({ hasText: title }).first().click();
}
async function openAgents(page, look) {
  stage = "OPEN_AGENTS";
  const known = app.windows();
  if (look) await page.locator(".frame-agents:visible").click();
  else await palette(page, "Open Agents Window");
  const agents = await findWindow(agentsRoot, known);
  profile.agents = agents;
  await sizeWindow(agents);
  await agents.locator(".new-chat-widget-container:visible").first().waitFor({ timeout: 40_000 });
  return agents;
}
const measured = (page) => page.evaluate(layout, [panelButton, barButtons]);
/** Waits for a theme and for the look to be there or gone, in one window. */
async function become(page, theme, look) {
  stage = "THEME";
  const right = async () => {
    const now = await measured(page);
    return now.theme === themes[theme].name && now.look === look;
  };
  await until(right, 20_000);
}
function setTheme(theme) {
  setSetting("workbench.colorTheme", themes[theme].setting);
}

/** The code file that is open uses the look's font, wrapping and minimap, or VS Code's own. */
async function openFileIs(page, name, look) {
  stage = "OPEN_FILE";
  const wanted = JSON.stringify({
    editors: 1,
    font: look ? "look" : "standard",
    wraps: look,
    minimap: !look,
    minimapShown: !look,
    stickyScroll: !look,
  });
  const right = async () => JSON.stringify(await page.evaluate(inPage.openFile)) === wanted;
  await until(right, 10_000).catch(() => {});
  const found = await page.evaluate(inPage.openFile);
  check(name + "_open_file", JSON.stringify(found) === wanted, found);
}
/** Nothing of the look is left when it is gone, and the open file follows. */
async function state(page, view, name, look) {
  stage = "STATE";
  const now = await page.evaluate(inPage.facts);
  check(`${name}_${view}_look`, now.look === look && (look || now.leftovers === 0), { look: now.look, ...(!look && { leftovers: now.leftovers }) });
  if (view === "editor") await openFileIs(page, name, look);
}
/** The question, the answer and the typed text: their contrast from the app's own colors, checked against the pixels on screen. */
async function readTexts(page, view, name) {
  stage = "TEXTS";
  await page.bringToFront();
  await settle(page);
  await quiet(page);
  const scope = view === "editor" ? pane + " " : "";
  const { asked, typed } = page.chat;
  const found = await page.evaluate(inPage.texts, {
    prompt: { places: scope + ".interactive-request .rendered-markdown", words: prompts[asked] },
    answer: { places: scope + ".interactive-response .rendered-markdown", words: answer(asked) },
    typed: { places: scope + ".interactive-input-part .monaco-editor .view-lines", words: prompts[typed] },
  });
  const result = {};
  for (const [text, one] of Object.entries(found)) {
    const picture = one.box && painted(await page.screenshot({ clip: one.box }));
    result[text] = judge(one, picture);
    log("TEXT", { case: caseName, name, view, text, ...result[text] });
  }
  return result;
}
/** `plain` has the same texts in plain VS Code, for a theme whose own colors are under the limit. Ours may not be weaker than those. */
async function readable(page, view, name, plain) {
  for (const [text, one] of Object.entries(await readTexts(page, view, name))) {
    const own = plain?.[text];
    check(`${name}_${view}_${text}_readable`, one.readable || noWeaker(one, own), { ...one, ...(own && { plain: own.ratio }) });
  }
}

const picker = (page) =>
  page.locator(page === profile.agents ? ".sessions-chat-session-type-picker:visible" : pane + " .chat-session-target-picker-item:visible").first();
const choices =
  ".action-widget .monaco-list-row:visible,.quick-input-widget .monaco-list-row:visible,.context-view [role=option]:visible,.context-view .monaco-list-row:visible";
/** With the look, the editor keeps the row with the agent picker behind its menu, whose items ignore a click in their first 100 ms. */
async function showPicker(page) {
  const seen = () => picker(page).isVisible();
  if (!(await until(seen, 5000).catch(() => false))) await toggleControls(page, seen);
}
async function toggleControls(page, done) {
  const entry = page.locator(".monaco-menu .action-label:visible").filter({ hasText: "Toggle Session Controls" }).first();
  await until(async () => {
    if (await done()) return true;
    try {
      await page.locator(pane + " .composite.title .codicon-toolbar-more").first().click({ timeout: 3000 });
      await entry.waitFor({ timeout: 1500 });
      await delay(300);
      await entry.click({ timeout: 1500 });
      return await until(done, 2000);
    } catch {}
    await page.keyboard.press("Escape");
  }, 25_000);
}
/** Chooses who answers. `offers` also checks that Codex and Claude are in the list. */
async function pickAgent(page, view, name, offers) {
  stage = "AGENT";
  await showPicker(page);
  const chosen = () =>
    picker(page).evaluate(
      (el, name) =>
        new RegExp(`\\b${name}\\b`, "i").test([el.innerText, ...[el, ...el.querySelectorAll("[aria-label]")].map((n) => n.ariaLabel)].join(" ")),
      name,
    );
  if (offers) {
    // Without the part `chat` on this Mac, both have to be there.
    const { claude } = saved("agents-in-dark")?.[view] ?? { claude: true };
    const listed = await until(async () => {
      await picker(page).click({ timeout: 3000 });
      await page.locator(choices).first().waitFor({ timeout: 2500 });
      const rows = await page.locator(choices).allInnerTexts();
      await page.keyboard.press("Escape");
      const has = (word) => rows.some((row) => word.test(row));
      return has(/\bCodex\b/) && (!claude || has(/\bClaude\b/)) && rows.length;
    }, 40_000).catch(() => 0);
    check(`${view}_offers_agents`, listed > 0, { rows: listed, codex: true, claude });
    await delay(500);
  }
  let picked = false;
  await until(async () => {
    // With the look, picking an agent with default permissions in the visible row hides that row again, and this button with it.
    if (!(await until(() => picker(page).isVisible(), 1500).catch(() => false))) await showPicker(page);
    if (await chosen()) return true;
    await picker(page).click({ timeout: 3000 });
    await page
      .locator(choices)
      .filter({ hasText: name === "Local" ? /^\s*Local\b/ : RegExp(`\\b${name}\\b`) })
      .first()
      .click({ timeout: 2500 })
      .then(
        () => (picked = true),
        () => page.keyboard.press("Escape"),
      );
    await delay(800);
    return (await picker(page).isVisible()) && chosen();
  }, 60_000).catch(async (error) => {
    log("NOT_PICKED", { case: caseName, view, agent: name, button: await picker(page).isVisible().catch(() => false), picked });
    throw error;
  });
}
/** The box to type in: in the chat pane, in a new chat of the Agents window, or in its open chat. */
function composer(page) {
  const scope = page !== profile.agents ? pane : page.chat ? agentsRoot : ".new-chat-widget-container:visible";
  return page.locator(scope).locator(".interactive-input-part:visible").filter({ has: page.locator(".monaco-editor:visible") }).last();
}
const typedIn = (box) =>
  box.evaluate((el) =>
    [...el.querySelectorAll(".monaco-editor .view-line")]
      .map((line) => line.textContent)
      .join("")
      .replaceAll("\u00a0", " ")
      .trim(),
  );
/** Types only into our own window, and only when the empty box really has the focus. */
async function type(page, words) {
  stage = "TYPE";
  await quiet(page);
  const box = composer(page);
  const editor = box.locator(".monaco-editor:visible").first();
  await editor.click();
  assert(await editor.evaluate((el) => el.contains(document.activeElement)));
  assert.equal(await typedIn(box), "");
  await page.keyboard.type(words, { delay: 12 });
  await until(async () => (await typedIn(box)) === words, 5000);
}
/** What the stand-in wrote down about the app's requests. */
const events = (kind) => {
  const file = join(profile.root, "audit/events");
  if (!fs.existsSync(file)) return [];
  const lines = fs.readFileSync(file, "utf8").split("\n").filter(Boolean);
  return lines.map((line) => JSON.parse(line)).filter((one) => one.kind === kind);
};
const turns = (code) => events("turn").filter((one) => one.code === code).length;
/** How many questions the stand-in has answered to the end. It keeps each chat in a file of its own. */
const answered = () => {
  const audit = join(profile.root, "audit");
  const chats = fs.readdirSync(audit).filter((name) => name.startsWith("thread-"));
  return chats.flatMap((name) => JSON.parse(fs.readFileSync(join(audit, name), "utf8")).turns).filter((turn) => turn.status === "completed").length;
};
const counts = (asked) => ({
  starts: events("start").length,
  chats: events("thread").length,
  received: turns(asked),
  receivedAny: events("turn").length,
  answered: answered(),
  unknownRequests: events("unhandled").length,
});
/** Sends what is typed, waits for the stand-in's answer, and types the next words without sending them. */
async function send(page, view, asked, next) {
  stage = "SEND";
  await quiet(page);
  const before = counts(asked);
  const box = composer(page);
  assert.equal(await typedIn(box), prompts[asked]);
  await box.locator(".monaco-editor:visible").first().click();
  await page.keyboard.press("Enter");
  stage = "ANSWER";
  const shown = page.locator(".interactive-response:visible .rendered-markdown:visible").filter({ hasText: answer(asked) }).last();
  const { reason, ...seconds } = await awaitAnswer({
    shown: () => shown.isVisible(),
    loading: () => page.locator(".interactive-response.chat-response-loading:visible").count(),
    dialog: () => page.locator(".monaco-dialog-box:visible").count(),
  });
  // Numbers and fixed names only, about what the stand-in got and what is on the page.
  const since = () => {
    try {
      const now = counts(asked);
      return Object.fromEntries(Object.keys(now).map((name) => [name, now[name] - before[name]]));
    } catch {
      return "UNREADABLE";
    }
  };
  if (reason) {
    const onPage = await page.evaluate(inPage.answerOnPage, answer(asked)).catch(() => ({ page: "UNREADABLE" }));
    const stillTyped = await typedIn(box).then((words) => words !== "", () => "UNREADABLE");
    log("ANSWER_MISSING", { case: caseName, view, asked, reason, ...seconds, standIn: since(), stillTyped, ...onPage });
    throw new Stop(reason);
  }
  log("ANSWERED", { case: caseName, view, asked, ...seconds });
  const reached = await page.evaluate(() => globalThis.__reachedDefault);
  check(`${view}_answer_${asked}`, turns(asked) === before.received + 1 && reached === 0, { received: turns(asked) - before.received, reached });
  page.chat = { asked, typed: next };
  await type(page, prompts[next]);
}
async function modelReady(page, view) {
  stage = "MODELS";
  const models = page
    .locator(view === "editor" ? pane : ".new-chat-widget-container:visible")
    .locator(".model-picker-name:visible,.model-picker-item:visible:not(:has(.model-picker-name))")
    .last();
  await until(async () => /Reef|Tide/i.test(await models.evaluate((el) => el.innerText + " " + el.ariaLabel)), 40_000);
}
/** Starts a chat with Codex, which is the offline stand-in here. */
async function startChat(page, view, offers = false) {
  stage = "CHAT";
  const width = async () => (await page.evaluate(inPage.columns)).chat;
  let ownWidth;
  let steps = 0;
  await page.evaluate(inPage.addDefaultAgent);
  await until(async () => (await page.evaluate(inPage.registered)).codex, 60_000);
  if (view === "editor") {
    const open = () => page.locator(pane + " .interactive-session:visible").first().isVisible();
    if (!(await until(open, 5000).catch(() => false))) await page.evaluate(inPage.openChat);
    await until(open, 20_000);
    // VS Code's own look opens this pane so narrow that the name of the model is cut to an icon or moves into a menu.
    if (!(await measured(page)).look) {
      stage = "PANE_WIDTH";
      ownWidth = await width();
      for (; steps < 6 && (await width()) < 480; steps++) {
        await page.evaluate(inPage.resizeChat("increase"));
        await delay(200);
      }
      assert((await width()) >= 480);
    }
  } else {
    const welcome = page.locator(".new-chat-widget-container:visible").first();
    await until(async () => /\btide-clock\b/i.test(await welcome.innerText()), 25_000);
  }
  await pickAgent(page, view, "Codex", offers);
  await modelReady(page, view);
  if (steps) {
    stage = "PANE_WIDTH_BACK";
    for (; steps; steps--) {
      await page.evaluate(inPage.resizeChat("decrease"));
      await delay(200);
    }
    await until(async () => (await width()) === ownWidth, 3000);
  }
  await type(page, prompts.first);
  await send(page, view, "first", "settingOff");
}
/** VS Code's own width of the side bar in the Agents window: `_defaultSideBarSize` in src/vs/sessions/browser/desktopWorkbench.ts. */
const ownAgentsSidebar = 280;
const views = (page, agents) => [
  ["editor", page],
  ["agents", agents],
];

/** Hovers a question, as a person would to find the button on its edge. */
async function startOver(page) {
  stage = "START_OVER";
  await page.bringToFront();
  await page.locator(pane + " .interactive-request:visible .rendered-markdown").first().hover();
  const item = page.locator(pane + " .checkpoint-container .chat-restore-checkpoint-item:visible").first();
  const label = item.locator(".action-label").filter({ hasText: "Start Over" });
  await label.waitFor({ timeout: 8000 });
  await delay(600);
  return { item, label };
}
/** Whether its words can be read and it has a ground of its own on the edge of the message. */
async function startOverReadable(page, name, must = true) {
  const { words } = await page.evaluate(inPage.texts, {
    words: { places: pane + " .checkpoint-container .action-label", words: "Start Over" },
  });
  const one = judge(words, words.box && painted(await page.screenshot({ clip: words.box })));
  if (must) check("start_over_" + name, one.measured && one.ratio >= 3, one);
  else log("START_OVER", { case: caseName, name, ...one });
}

/** VS Code asks the Mac for its appearance through this one value. Here the Mac's answer is replaced, and nothing else. */
const macSays = (dark) =>
  app.evaluate(({ nativeTheme }, dark) => {
    Object.defineProperty(nativeTheme, "shouldUseDarkColors", { configurable: true, get: () => dark });
    nativeTheme.emit("updated");
  }, dark);
const followMac = { "window.autoDetectColorScheme": true };

/** Where everything is once the window has come to rest, with everything on it as text for the comparison. */
async function measure(page, name, view) {
  stage = "MEASURE";
  await page.bringToFront();
  if (view === "agents") await until(async () => (await page.evaluate(inPage.facts)).run !== "none", 15_000).catch(() => {});
  log("AT_REST", { case: caseName, name, view, still: await settle(page) });
  const now = await measured(page);
  save(`${name}-${view}-layout`, now);
  save(`${name}-${view}-elements`, await page.evaluate(inPage.describe));
  return now;
}
/** A start in high contrast, then the other high contrast theme and a light one, in both windows. The same with and without the mod. */
async function starts(prefix, extra) {
  const page = await launch({ theme: "hc-dark", extra });
  const agents = await openAgents(page, false);
  for (const theme of ["hc-dark", "hc-light", "light"]) {
    setTheme(theme);
    for (const [view, one] of views(page, agents)) {
      await become(one, theme, false);
      const now = await measure(one, `${prefix}-${theme}`, view);
      log("TITLE_BAR", { case: caseName, theme, view, height: now.bar[3] });
      if (prefix === "compare") await state(one, view, theme, false);
      await shot(one, `${prefix}-${theme}-${view}`);
    }
  }
}

const cases = {
  /** The pictures of the Store again, without any agent, to compare them by eye. */
  async still() {
    const page = await launch({ agents: false });
    await become(page, "dark", true);
    await shot(page, "still-editor");
    await shot(await openAgents(page, true), "still-agents");
  },

  /** One chat in each window through every kind of theme. In the light one, the open chats have to go on. */
  async chat() {
    const page = await launch({ chat: true });
    await become(page, "dark", true);
    await startChat(page, "editor");
    const agents = await openAgents(page, true);
    await become(agents, "dark", true);
    await startChat(agents, "agents");
    const start = {};
    const agentsInDark = {};
    for (const [n, theme] of ["dark", "light", "dark", "hc-dark", "hc-light", "dark"].entries()) {
      const look = theme === "dark";
      const name = n === 2 ? "again" : n === 5 ? "last" : theme;
      setTheme(theme);
      for (const [view, one] of views(page, agents)) {
        await become(one, theme, look);
        await state(one, view, name, look);
        await readable(one, view, name);
        // Claude's own start may need more than this offline Mac has. Then no theme can offer it, and the log says so.
        const both = async () => Object.values(await one.evaluate(inPage.registered)).every(Boolean);
        if (n === 0 && !(await until(both, 20_000).catch(() => false))) log("AGENT_MISSING_IN_DARK", { case: caseName, view });
        const now = await one.evaluate(inPage.registered);
        if (n === 0) agentsInDark[view] = now;
        check(`${name}_${view}_agents_as_in_dark`, now.codex && now.claude === agentsInDark[view].claude, now);
        if (n < 5) await shot(one, `${name}-${view}`);
        if (theme === "light") {
          await send(one, view, "settingOff", "beforeStop");
          const first = one.locator(".interactive-response .rendered-markdown").filter({ hasText: answer("first") });
          check(`light_${view}_first_answer_still_there`, (await first.count()) > 0);
        }
        const places = await measured(one);
        if (n === 0) start[view] = places;
        else if (look) {
          const { same, parts } = exactly({ ...places, buttons: [] }, { ...start[view], buttons: [] });
          log("AS_AT_FIRST", { case: caseName, name, view, same, parts, buttons: buttonChanges(start[view].buttons, places.buttons) });
        }
      }
    }
    save("agents-in-dark", agentsInDark);

    stage = "SETTING_OFF";
    setSetting(choice, false);
    for (const [view, one] of views(page, agents)) {
      await until(async () => !(await measured(one)).look, 20_000);
      await state(one, view, "off", false);
      await readable(one, view, "off");
      await shot(one, "off-" + view);
    }
    stage = "SETTING_ON";
    setSetting(choice, undefined);
    for (const [view, one] of views(page, agents)) {
      await become(one, "dark", true);
      await state(one, view, "on_again", true);
      await readable(one, view, "on_again");
    }
  },

  /** The Settings page finds our setting by "workbench" and doesn't show the internal one. */
  async settings() {
    const page = await launch({});
    await become(page, "dark", true);
    await palette(page, "Preferences: Open Settings (UI)");
    stage = "SETTINGS";
    const search = page.locator(".settings-editor:visible .search-container .monaco-editor").first();
    await search.waitFor({ timeout: 20_000 });
    const look = async (words) => {
      await quiet(page);
      await search.click();
      assert(await search.evaluate((el) => el.contains(document.activeElement)));
      await page.keyboard.press("Meta+a");
      await page.keyboard.type(words, { delay: 12 });
      await delay(3000);
    };
    await look("workbench");
    const tree = await page.locator(".settings-editor-tree:visible").first().boundingBox();
    await page.mouse.move(tree.x + tree.width / 2, tree.y + tree.height / 2);
    const found = new Map();
    // The page only holds the rows on screen, so go down until nothing new comes.
    for (let i = 0, old = 0; i < 400 && old < 8; i++) {
      const before = found.size;
      for (const { key, label } of await page.evaluate(inPage.settingKeys)) found.set(key, label);
      old = found.size === before ? old + 1 : 0;
      await page.mouse.wheel(0, 350);
      await delay(120);
    }
    check("settings_page", settingsRight([...found.keys()]) && found.get(choice).includes("Agent Workbench"), {
      settings: found.size,
      ours: found.has(choice),
      internal: found.has("workbench.skin"),
    });
    await look("workbench.skin");
    const exact = (await page.evaluate(inPage.settingKeys)).map((one) => one.key);
    check("internal_setting_not_found_by_name", !exact.includes("workbench.skin"));
    await look("Agent Workbench");
    check("setting_found_by_title", (await page.evaluate(inPage.settingKeys)).some((one) => one.key === choice));
    await shot(page, "settings");
  },

  /** A start directly in a light theme, with a new chat in both windows. Both agents must be on offer there. */
  async light() {
    const page = await launch({ theme: "light", chat: true });
    await become(page, "light", false);
    await settle(page);
    save("start-light-layout", await measured(page));
    await startChat(page, "editor", true);
    save("start-light-columns", await page.evaluate(inPage.columns));
    const agents = await openAgents(page, false);
    await become(agents, "light", false);
    await startChat(agents, "agents", true);
    const { sidebar } = await agents.evaluate(inPage.columns);
    check("start_light_agents_own_sidebar", sidebar === ownAgentsSidebar, { now: sidebar, wanted: ownAgentsSidebar });
    for (const [view, one] of views(page, agents)) {
      await state(one, view, "start_light", false);
      await readable(one, view, "start_light");
      await shot(one, "start-light-" + view);
    }
  },

  async compare() {
    await starts("compare", {});
  },
  /** VS Code without the mod. The Agents window gets the two settings that stay on with the mod. */
  async plain() {
    await starts("plain", { "chat.automations.enabled": true, "sessions.workspaces.enabled": true });
    for (const theme of ["hc-dark", "hc-light", "light"])
      for (const view of ["editor", "agents"]) {
        const name = `${theme}-${view}`;
        const { same, ...fields } = exactly(saved(`compare-${name}-layout`), saved(`plain-${name}-layout`));
        check(name.replaceAll("-", "_") + "_same_as_plain", same, fields);
      }
    const complete = compare("compare", "plain", ["hc-dark", "hc-light", "light"].flatMap((theme) => [`${theme}-editor`, `${theme}-agents`]), {
      log,
      read: (name) => ({ elements: saved(name + "-elements"), picture: fs.readFileSync(join(out, name + ".png")) }),
      most: 2,
      known: knownClasses,
      fail: (view, fields) => check(view.replaceAll("-", "_") + "_elements_as_plain", false, fields),
    });
    check("all_compared", complete);
  },

  /** VS Code follows the Mac: first what this Mac really says, then its answer changes with both windows open. */
  async mac() {
    const page = await launch({ settings: followMac });
    let dark = await app.evaluate(({ nativeTheme }) => nativeTheme.shouldUseDarkColors);
    log("MAC_STARTS", { dark });
    const pages = [["editor", page]];
    await become(page, dark ? "dark" : "light", dark);
    pages.push(["agents", await openAgents(page, dark)]);
    for (const [n, next] of [dark, !dark, dark].entries()) {
      dark = next;
      if (n) await macSays(dark);
      for (const [view, one] of pages) {
        const theme = dark ? "dark" : "light";
        await become(one, theme, dark);
        await state(one, view, `mac_${n + 1}_${theme}`, dark);
        if (n < 2) await shot(one, `mac-${theme}-${view}`);
      }
    }
  },

  /** A light theme from an extension. VS Code doesn't know it before extensions are loaded, so only the end has to be right. */
  async paper() {
    let page = await launch({ theme: "paper", chat: true });
    const flash = (start) => async () => {
      const seen = await page.evaluate(() => ({ watched: globalThis.__lookWatched === true, look: globalThis.__lookSeen === true }));
      log("LOOK_AT_START", { case: caseName, start, ...seen });
    };
    await become(page, "paper", false);
    await flash("first")();
    // A column can keep the width from that first moment until the next start, so here it is only noted.
    await settle(page);
    const { same, parts } = exactly({ ...(await measured(page)), buttons: [] }, { ...saved("start-light-layout"), buttons: [] });
    await startChat(page, "editor");
    log("FIRST_START_LAYOUT", { case: caseName, same, parts, now: await page.evaluate(inPage.columns), own: saved("start-light-columns") });
    const agents = await openAgents(page, false);
    await become(agents, "paper", false);
    await startChat(agents, "agents");
    for (const [view, one] of views(page, agents)) {
      await state(one, view, "paper", false);
      await readable(one, view, "paper");
      await shot(one, "paper-" + view);
    }
    assert(await closeApp());
    page = await launch();
    await become(page, "paper", false);
    await flash("second")();
    await settle(page);
    await state(page, "editor", "paper_again", false);
    // Now the same columns as after a start in VS Code's own light theme.
    const [now, own] = [await page.evaluate(inPage.columns), saved("start-light-columns")];
    check("paper_columns_as_own_light_theme", own && JSON.stringify(now) === JSON.stringify(own), { now, own });
  },

  /** The patch before this fix. Dark must be fine there too, so a red light part is the fault and not the check. */
  async old() {
    const page = await launch({ chat: true });
    await become(page, "dark", true);
    await startChat(page, "editor");
    const agents = await openAgents(page, true);
    await startChat(agents, "agents");
    for (const [view, one] of views(page, agents)) {
      await readable(one, view, "old_dark");
      await shot(one, "old-dark-" + view);
    }
    setTheme("light");
    const found = {};
    for (const [view, one] of views(page, agents)) {
      await become(one, "light", true);
      for (const [text, result] of Object.entries(await readTexts(one, view, "old_light"))) found[`${view}_${text}`] = result;
      await shot(one, "old-light-" + view);
    }
    check("old_patch_is_caught", caught(found), {
      low: Object.keys(found).filter((name) => found[name].ratio < 4.5),
      unmeasured: Object.keys(found).filter((name) => !found[name].measured),
    });
  },

  /** A first start with two more light themes that come with VS Code. */
  quiet: () => otherLight("quiet"),
  solarized: () => otherLight("solarized"),

  /** The setting off and on while the theme is light, then dark. No prompt may come up, which `quiet` checks each time. */
  async choice() {
    const page = await launch({ theme: "light" });
    await become(page, "light", false);
    const agents = await openAgents(page, false);
    for (const [name, value] of [["off", false], ["on", undefined]]) {
      setSetting(choice, value);
      await delay(3000);
      for (const [view, one] of views(page, agents)) {
        await quiet(one);
        await become(one, "light", false);
        await state(one, view, "light_setting_" + name, false);
      }
    }
    setTheme("dark");
    for (const [view, one] of views(page, agents)) {
      await become(one, "dark", true);
      await quiet(one);
      await state(one, view, "then_dark", true);
    }
  },

  /** The Mac switches while a draft is typed in both windows. Then Start Over in each of its states. */
  async draft() {
    const page = await launch({ chat: true, settings: followMac });
    await macSays(true);
    await become(page, "dark", true);
    await startChat(page, "editor");
    const agents = await openAgents(page, true);
    await become(agents, "dark", true);
    await startChat(agents, "agents");
    const sizes = (one) => one.evaluate(inPage.columns);
    const before = {};
    for (const [view, one] of views(page, agents)) {
      await one.bringToFront();
      await quiet(one);
      await composer(one).locator(".monaco-editor:visible").first().click();
      assert(await composer(one).evaluate((el) => el.contains(document.activeElement)));
      await settle(one);
      before[view] = await sizes(one);
    }
    for (const dark of [false, true]) {
      await macSays(dark);
      const theme = dark ? "dark" : "light";
      for (const [view, one] of views(page, agents)) {
        await become(one, theme, dark);
        await settle(one);
        const kept = await typedIn(composer(one));
        const focus = await composer(one).evaluate((el) => el.contains(document.activeElement));
        const now = await sizes(one);
        check(`${theme}_${view}_draft_kept`, kept === prompts.settingOff);
        check(`${theme}_${view}_focus_kept`, focus);
        // The look has a narrower side bar of its own in the Agents window. It leaves with the look and comes back with it.
        const wanted = view === "agents" && !dark ? { ...before[view], sidebar: ownAgentsSidebar } : before[view];
        check(`${theme}_${view}_panes_kept`, JSON.stringify(now) === JSON.stringify(wanted), { before: before[view], wanted, now });
        await readable(one, view, "draft_" + theme);
        await shot(one, `draft-${theme}-${view}`);
      }
    }
    await page.bringToFront();
    await settle(page);
    const { item, label } = await startOver(page);
    await startOverReadable(page, "at_rest", false);
    await shot(page, "start-over-rest", false);
    await label.hover();
    await delay(600);
    await startOverReadable(page, "on_hover");
    await shot(page, "start-over-hover", false);
    // VS Code asks first only when the chat has changed files, and no agent changes any here. So for this step alone the answer to
    // "are there edits" is replaced, to see the question. It is taken back, and the chat must still be there.
    stage = "START_OVER_ASKS";
    const real = await page.evaluate(inPage.chatEdits());
    check("start_over_chat_without_edits", real.agentHost && real.requests === 1 && !real.edits, real);
    check("start_over_edits_simulated", (await page.evaluate(inPage.chatEdits(true))).edits);
    await label.click();
    await until(() => item.evaluate((el) => el.classList.contains("confirming")), 5000);
    await delay(600);
    await shot(page, "start-over-confirm", false);
    stage = "START_OVER_ASKS";
    await item.locator(".chat-restore-checkpoint-cancel").click();
    await until(async () => !(await item.evaluate((el) => el.classList.contains("confirming"))), 5000);
    await readable(page, "editor", "after_cancel");
    // And as it really is, without edits: VS Code starts over at once, and the typed words stay.
    stage = "START_OVER_AT_ONCE";
    check("start_over_edits_real_again", !(await page.evaluate(inPage.chatEdits(false))).edits);
    const again = await startOver(page);
    stage = "START_OVER_AT_ONCE";
    await again.label.click();
    const asked = await again.item.evaluate((el) => el.classList.contains("confirming"), undefined, { timeout: 1000 }).catch(() => false);
    const questions = () => page.locator(pane + " .interactive-request:visible").count();
    await until(async () => !(await questions()), 8000).catch(() => {});
    const after = { asked, questions: await questions(), dialogs: await page.locator(".monaco-dialog-box:visible").count() };
    check("start_over_without_edits_at_once", !asked && !after.questions && !after.dialogs, after);
    check("start_over_draft_kept", (await typedIn(composer(page))) === prompts.settingOff);
    await quiet(page);
  },

  /** An inline edit box is open while the theme changes. It closes with the look, and its words come back with it. */
  async inline() {
    const page = await launch({ chat: true });
    await become(page, "dark", true);
    await page.evaluate(inPage.addDefaultAgent);
    await until(async () => (await page.evaluate(inPage.registered)).codex, 60_000);
    // Codex names its models once a chat is there. Without one the shortcut opens VS Code's own inline chat.
    await pickAgent(page, "editor", "Codex", false);
    stage = "INLINE_MODELS";
    await until(async () => (await page.evaluate(inPage.agentModels)) > 0, 40_000);
    const box = page.locator(".edit-box:visible").first();
    const open = async () => {
      stage = "INLINE_EDIT";
      await quiet(page);
      await page.locator(".part.editor .view-line").filter({ hasText: "function heightAt" }).first().click({ position: { x: 90, y: 9 } });
      await page.keyboard.press("Meta+k");
      await box.waitFor({ timeout: 10_000 });
    };
    await open();
    await box.locator("textarea").fill("Round it to one decimal");
    const font = await box.locator("textarea").evaluate((el) => {
      const [own, page] = [el, document.querySelector(".monaco-workbench")].map((one) => getComputedStyle(one));
      return { asPage: own.fontFamily === page.fontFamily, size: parseFloat(own.fontSize), weight: own.fontWeight };
    });
    log("INLINE_EDIT_FONT", font);
    await shot(page, "inline-edit");
    setTheme("light");
    await become(page, "light", false);
    check("inline_edit_closes", await box.waitFor({ state: "hidden", timeout: 8000 }).then(() => true, () => false));
    await state(page, "editor", "after_inline_edit", false);
    setTheme("dark");
    await become(page, "dark", true);
    await open();
    check("inline_edit_words_come_back", (await box.locator("textarea").inputValue()) === "Round it to one decimal");
    await page.keyboard.press("Escape");
  },

  /** The line about changed files under an answer, whose font was wrong. No agent runs, and nothing is sent. */
  async files() {
    const page = await launch({ chat: true });
    await become(page, "dark", true);
    await pickAgent(page, "editor", "Local", false);
    stage = "ADD_ANSWER";
    // The button names the new agent a moment before its chat is there.
    await until(() => page.evaluate(inPage.localChatReady), 20_000);
    await page.evaluate(inPage.addAnswer, {
      question: "Show the next low tide too",
      answer: "The clock now shows the next low tide below the high one.",
      changes: reviewChanges(profile.work),
    });
    await page.locator(".chat-editor-overlay-widget:visible").first().waitFor({ timeout: 15_000 });
    await shot(page, "files-changed");
  },

  /** With the session controls hidden, no level but the default may be hidden with them. */
  async levels() {
    const page = await levelsStart();
    await eachLevel(page, async (agent, name, first, again) => {
      const right = name === "default" ? missing : there;
      check(`level_${agent}_${name.replaceAll("-", "_")}_${name === "default" ? "hidden" : "visible"}`, right(first) && right(again), { again });
      await shot(page, `level-${agent}-${name}`);
    });
    // The same in a chat that has started, where VS Code reads the level from the running session.
    await pickAgent(page, "editor", "Codex", false);
    await chooseLevel(page, "Codex", levels.Codex["full-access"]);
    await hideControls(page);
    await modelReady(page, "editor");
    await type(page, prompts.first);
    await send(page, "editor", "first", "settingOff");
    await closeAndOpenChat(page);
    const sent = await seenLevel(page, "Codex", levels.Codex["full-access"]);
    check("level_codex_sent_visible", there(sent), sent);
    await shot(page, "level-codex-sent");
  },
  /** VS Code's setting that approves every tool leaves the level of a chat at its default. The row has to come back for it. */
  async levelsSetting() {
    const page = await levelsStart();
    const words = levels.Local.default;
    await pickAgent(page, "editor", "Local", false);
    await chooseLevel(page, "Local", words);
    await hideControls(page);
    for (const [name, value, right] of [["off", undefined, missing], ["on", true, there], ["off_again", undefined, missing]]) {
      setSetting("chat.tools.global.autoApprove", value);
      stage = "LEVEL";
      await until(async () => (await levelNow(page, "Local")).row === (value === true), 8000).catch(() => {});
      const now = await seenLevel(page, "Local", words);
      check("level_approve_everything_" + name, right(now), now);
    }
  },
  /** The Agents window has nothing to hide its row with. Its new chat and its open chat have to show the level too. */
  async levelsAgents() {
    const page = await levelsStart();
    const agents = await openAgents(page, true);
    await become(agents, "dark", true);
    await agents.evaluate(inPage.addDefaultAgent);
    await until(async () => Object.values(await agents.evaluate(inPage.registered)).every(Boolean), 60_000);
    for (const agent of ["Claude", "Codex"]) {
      await pickAgent(agents, "agents", agent, false);
      for (const [name, words] of Object.entries(levels[agent])) {
        await quiet(agents);
        await chooseLevel(agents, agent, words);
        const now = await seenLevel(agents, agent, words);
        check(`level_agents_${agent.toLowerCase()}_${name.replaceAll("-", "_")}_visible`, there(now), now);
      }
      await shot(agents, agent === "Claude" ? "level-agents-claude-bypass" : "level-agents-codex-full-access");
    }
    await modelReady(agents, "agents");
    await type(agents, prompts.first);
    await send(agents, "agents", "first", "settingOff");
    const sent = await seenLevel(agents, "Codex", levels.Codex["full-access"]);
    check("level_agents_codex_sent_visible", there(sent), sent);
    await shot(agents, "level-agents-codex-sent");
  },
  /** The patch before that fix, with the same steps and the same check. VS Code marks the levels of a local chat, so those were there. */
  async levelsBefore() {
    const page = await levelsStart();
    const found = {};
    await eachLevel(page, async (agent, name, first, again) => {
      found[`${agent}_${name}`] = there(first) && there(again) ? "visible" : missing(first) && missing(again) ? "missing" : "unclear";
    });
    const wanted = Object.fromEntries(Object.keys(found).map((name) => [name, /^local_a/.test(name) ? "visible" : "missing"]));
    check("rule_before_is_caught", Object.keys(found).length === 11 && JSON.stringify(found) === JSON.stringify(wanted), found);
  },

  /** VS Code's buttons for the branch and the place of work under an open chat, in a folder with Git. */
  repo: () => inRepo("repo"),
  plainSolarized,
  oldRepo: () => inRepo("old-repo"),
};
/**
 * The permission levels that can be chosen in this app, with the words that VS Code shows for them. The first of each agent is its
 * default. Copilot needs an account, so its levels are only in the unit tests, like a value that VS Code doesn't know.
 */
const levels = {
  Codex: { default: "Default Permissions", "auto-review": "Auto-Review", "full-access": "Full Access" },
  Claude: {
    default: "Ask Before Edits",
    "accept-edits": "Edit Automatically",
    plan: "Plan Mode",
    auto: "Auto Mode",
    bypass: "Bypass Permissions",
  },
  Local: { default: "Default permissions", "allow-all": "Allow all", autopilot: "Autopilot (Preview)" },
};
const chips = {
  Codex: '[class~="agent-host-chat-input-picker-host-codex.permissionsPreset"] .action-label',
  Claude: ".agent-host-chat-input-picker-host-permissionMode .action-label",
  Local: '.action-label[aria-label^="Permission picker"]',
};
/** Where the level is: under the input in the editor window and in an open chat, and in the new chat of the Agents window. */
const placeOf = (page, agent) => {
  if (page !== profile.agents) return { row: pane + " .chat-secondary-toolbar", chip: chips[agent] };
  return { row: page.chat ? ".chat-secondary-toolbar" : ".new-chat-widget-container", chip: '.action-label[aria-label^="Pick Approvals"]' };
};
const levelNow = (page, agent) => page.evaluate(inPage.level, placeOf(page, agent));
async function chooseLevel(page, agent, words) {
  stage = "LEVEL";
  const { row, chip } = placeOf(page, agent);
  const button = page.locator(`${row} ${chip}:visible`).first();
  const seen = () => button.isVisible();
  const chosen = async () => (await levelNow(page, agent)).words === words;
  await until(async () => (await levelNow(page, agent)).words, 40_000);
  if (await chosen()) return;
  if (page !== profile.agents && !(await until(seen, 2000).catch(() => false))) await toggleControls(page, seen);
  let listed = false;
  await until(async () => {
    if (await chosen()) return true;
    await button.click({ timeout: 3000 });
    const item = page.locator(".action-widget .monaco-list-row:visible").filter({ hasText: words }).first();
    if (!(await item.click({ timeout: 2500 }).then(() => true, () => false))) return void (await page.keyboard.press("Escape"));
    listed = true;
    // VS Code asks once before a local chat may act without asking.
    const enable = page.locator(".monaco-dialog-box:visible .monaco-button:visible").filter({ hasText: /^\s*Enable\s*$/ });
    if (agent === "Local" && (await until(() => enable.isVisible(), 2000).catch(() => false))) await enable.click();
    return until(chosen, 3000).catch(() => false);
  }, 40_000).catch(async (error) => {
    // Which step it was, in fixed words: whether the button was there, its item was clicked, and which level is on.
    const now = await levelNow(page, agent).catch(() => ({}));
    const level = Object.keys(levels[agent]).find((name) => levels[agent][name] === now.words) ?? (now.words ? "other" : "none");
    log("NOT_CHOSEN", { case: caseName, agent, wanted: Object.keys(levels[agent]).find((name) => levels[agent][name] === words), level, button: await seen().catch(() => false), listed });
    throw error;
  });
}
/** The session controls as they are by themselves: hidden. */
async function hideControls(page) {
  stage = "CONTROLS";
  const open = () => page.locator(pane + " .chat-viewpane-container.show-session-controls").count();
  if (await open()) await toggleControls(page, async () => !(await open()));
}
async function closeAndOpenChat(page) {
  stage = "CHAT_AGAIN";
  const there = () => page.locator(pane + " .chat-viewpane-container:visible").count();
  await page.evaluate(inPage.closeChat);
  await until(async () => !(await there()), 8000);
  await page.evaluate(inPage.openChat);
  await until(there, 8000);
}
/** What a person sees of the level, by its size and place and in the pixels on screen. */
async function seenLevel(page, agent, words) {
  await settle(page);
  stage = "LEVEL_SEEN";
  await quiet(page);
  const now = await levelNow(page, agent);
  const { row, chip } = placeOf(page, agent);
  const { text } = await page.evaluate(inPage.texts, { text: { places: `${row} ${chip}`, words } });
  const { measured, ratio } = judge(text, now.label && text.box && painted(await page.screenshot({ clip: text.box })));
  return { right: now.words === words, row: now.row, label: now.label, painted: measured, ratio, height: now.height, width: now.width };
}
const missing = (now) => now.right && !now.row && !now.label && now.height === 0;
const there = (now) => now.right && now.row && now.label && now.painted;
/** Chooses each level in the editor window, hides the session controls, and closes and opens the chat. */
async function eachLevel(page, visit) {
  for (const agent of Object.keys(levels)) {
    await pickAgent(page, "editor", agent, false);
    for (const [name, words] of Object.entries(levels[agent])) {
      await quiet(page);
      await chooseLevel(page, agent, words);
      await hideControls(page);
      const first = await seenLevel(page, agent, words);
      await closeAndOpenChat(page);
      const again = await seenLevel(page, agent, words);
      log("LEVEL", { case: caseName, agent, level: name, first, again });
      await visit(agent.toLowerCase(), name, first, again);
    }
  }
}
async function levelsStart() {
  const page = await launch({ chat: true, claude: true });
  await become(page, "dark", true);
  await page.evaluate(inPage.addDefaultAgent);
  await until(async () => Object.values(await page.evaluate(inPage.registered)).every(Boolean), 60_000);
  // Without an account VS Code doesn't keep a level, so Claude's stand-in has to be in use first.
  stage = "CLAUDE_READY";
  await until(() => page.evaluate(inPage.claudeReady), 60_000);
  return page;
}
/** Class names from VS Code's own style sheets, the only ones that may be named in the log. */
let classes;
function knownClasses() {
  if (classes) return classes;
  classes = new Set();
  const root = join(src, "src/vs");
  for (const file of fs.readdirSync(root, { recursive: true }))
    if (file.endsWith(".css"))
      for (const [, name] of fs.readFileSync(join(root, file), "utf8").matchAll(/\.([a-z][a-z-]{1,60})(?![\w-])/g)) classes.add(name);
  return classes;
}
/** The chat in Solarized Light without the mod. Its own text colors are under the usual limit, so these are the numbers to reach. */
async function plainSolarized() {
  const page = await launch({ theme: "solarized", chat: true });
  await become(page, "solarized", false);
  const agents = await openAgents(page, false);
  const found = {};
  for (const [view, one] of views(page, agents)) {
    await become(one, "solarized", false);
    await startChat(one, view);
    found[view] = await readTexts(one, view, "plain_solarized");
    check(`plain_solarized_${view}_measured`, Object.values(found[view]).every((text) => text.measured));
  }
  save("plain-solarized-texts", found);
}
async function otherLight(theme) {
  const page = await launch({ theme, chat: true });
  await become(page, theme, false);
  const agents = await openAgents(page, false);
  for (const [view, one] of views(page, agents)) {
    await become(one, theme, false);
    await startChat(one, view);
    await state(one, view, theme, false);
    await readable(one, view, theme, saved(`plain-${theme}-texts`)?.[view]);
    await shot(one, `${theme}-${view}`);
  }
}
async function inRepo(name) {
  const page = await launch({ chat: true, git: true });
  await become(page, "dark", true);
  const agents = await openAgents(page, true);
  await startChat(agents, "agents");
  log("PLACE_BUTTONS", { case: caseName, buttons: await agents.evaluate(inPage.placeButtons) });
  await shot(agents, name + "-agents");
}

/** VS Code's own type check, and the unit tests of the files that the mod changes. Only counts and codes are logged. */
function unitTests() {
  stage = "TYPES";
  const home = fs.realpathSync(fs.mkdtempSync("/tmp/cs-"));
  const env = {
    HOME: home,
    CFFIXED_USER_HOME: home,
    TMPDIR: home,
    PATH: dirname(process.execPath) + ":/usr/bin:/bin:/usr/sbin:/sbin",
    LANG: "en_US.UTF-8",
  };
  const run = (file, args) =>
    spawnSync(file, args, {
      cwd: src,
      env,
      encoding: "utf8",
      timeout: 9 * 60_000,
      killSignal: "SIGKILL",
      maxBuffer: 512 * 1024 ** 2,
      stdio: ["ignore", "pipe", "pipe"],
    });
  const types = run(join(src, "node_modules/.bin/tsc"), ["--project", "./src/tsconfig.json", "--noEmit", "--skipLibCheck"]);
  const codes = [...types.stdout.matchAll(/error TS(\d+)/g)].map((m) => Number(m[1]));
  check("types", types.status === 0, { status: types.status, errors: codes.length, first: codes.slice(0, 5) });
  const start = (list) => {
    const args = ["test/unit/electron/index.js", "--use-mock-keychain", "--password-store=basic", "--reporter", "full-json-stream"];
    const tests = run(program, [...args, ...list.flatMap((file) => ["--run", file])]);
    try {
      return { status: tests.status, report: "COMPLETE", ...read(tests.stdout) };
    } catch (error) {
      return { status: tests.status, report: /^[A-Z_]{3,30}$/.test(error.message) ? error.message : "UNKNOWN", passed: [], failed: [] };
    }
  };
  const counts = ({ status, report, passed, failed }) => ({ status, report, passing: passed.length, failing: failed.length });
  stage = "UNIT_TESTS";
  // Every test file that the mod changes or adds, two that cover code it changes, and one whose menus must
  // stay as they are when it shares a window with the new tests.
  const files = [
    ...new Set([
      ...[...fs.readFileSync(versions.new.patch, "utf8").matchAll(/^\+\+\+ b\/(src\/\S+\.test\.ts)$/gm)].map((m) => m[1]),
      "src/vs/workbench/test/browser/parts/auxiliaryBarPart.test.ts",
      "src/vs/sessions/test/browser/titlebarPart.test.ts",
      "src/vs/sessions/contrib/sessions/test/browser/sessionsActions.test.ts",
    ]),
  ];
  for (const file of files) assert(fs.existsSync(join(src, file)));
  const all = start(files);
  const good = (tests, least) => tests.status === 0 && tests.report === "COMPLETE" && tests.passed.length >= least && !tests.failed.length;
  check("unit_tests", good(all, 4000), { files: files.length, ...counts(all) });
  const inAll = (title) => all.passed.some((test) => (test.title ?? "") === title);
  const theme = [
    "shows in dark themes only",
    "goes by the chosen theme until the theme is loaded",
    ...["by default", "with an explicit choice"].map(
      (how) => `leaves an open window in light and high contrast themes and comes back in a dark one, ${how}`,
    ),
  ];
  const agents = "keeps only Automations and workspaces in themes without the look, and comes back in a dark one";
  check("new_unit_tests_ran", [...theme, agents].every(inAll));
  const menus = [
    "does not contribute New Nested Session to the session or chat header overflow",
    "contributes the Side Chats submenu to the pane group of the session overflow",
  ];
  check("menu_tests_in_same_window", menus.every(inAll));

  stage = "OLD_RULE";
  const path = "vs/workbench/contrib/skin/common/skinDefaults";
  const file = join(src, "src", path + ".ts");
  const own = fs.readFileSync(file, "utf8");
  const swap = (text, from, to) => {
    assert.equal(text.split(from).length, 2);
    return text.replace(from, to);
  };
  const names = "\tThemeSettingDefaults.COLOR_THEME_LIGHT, 'Light Modern', 'Light+', 'Visual Studio Light', 'Quiet Light', 'Solarized Light',\n";
  const oldRule = swap(swap(own, names, ""), "return theme.type !== ColorScheme.DARK;", "return isHighContrast(theme.type);");
  const built = () => fs.readFileSync(join(src, "out", path + ".js"), "utf8").includes("Quiet Light");
  const two = ["skinTheme", "skinDefaults"].map((name) => `src/vs/workbench/contrib/skin/test/browser/${name}.test.ts`);
  let without;
  try {
    fs.writeFileSync(file, oldRule);
    rebuild();
    assert(!built());
    without = start(two);
  } finally {
    fs.writeFileSync(file, own);
    rebuild();
  }
  assert(built());
  check("new_tests_fail_with_old_rule", without.report === "COMPLETE" && onlyThese(without.failed, theme), counts(without));
  const again = start(two);
  check("new_tests_pass_with_new_rule", good(again, theme.length) && theme.every((title) => again.passed.some((test) => test.title === title)), counts(again));
  fs.rmSync(home, { recursive: true, force: true, maxRetries: 3 });
  verifyBuild();
}

/** True only when the app has ended and no process still names this case's throwaway folder. */
async function closeApp() {
  if (!profile) return true;
  if (app) {
    const child = app.process();
    const over = () => child.exitCode !== null || child.signalCode !== null;
    await Promise.race([app.close().catch(() => {}), delay(10_000, undefined, { ref: false })]);
    if (!over()) child.kill("SIGKILL");
    await until(over, 5000);
    app = undefined;
  }
  const running = () => execFileSync("/bin/ps", ["-axwwo", "command="], { encoding: "utf8", maxBuffer: 64 * 1024 ** 2 });
  await until(() => !running().includes(profile.root), 10_000);
  return true;
}
/** Stages that wait for something to show, where only that thing is missing when the time is up. */
const waits = [
  ...["THEME", "MODELS", "PANE_WIDTH", "PANE_WIDTH_BACK", "AGENT", "ADD_ANSWER", "INLINE_MODELS", "INLINE_EDIT"],
  ...["START_OVER", "START_OVER_ASKS", "START_OVER_AT_ONCE", "CLAUDE_READY", "LEVEL", "CONTROLS", "CHAT_AGAIN"],
];
/** Whether a case only missed something, with the app and every window as they should be. Anything else ends the part. */
async function onlyMissed(error) {
  if (reasonOf(error) !== "TIMEOUT" || !waits.includes(stage)) return false;
  const at = stage;
  const child = app.process();
  if (child.exitCode !== null || child.signalCode !== null || !app.windows().length) return false;
  for (const page of app.windows()) await Promise.race([quiet(page), delay(5000, undefined, { ref: false }).then(() => Promise.reject(Error("no answer")))]);
  log("MISSED", { case: caseName, stage: at });
  return true;
}
const runAll = (names) =>
  runCases(names, {
    log,
    onlyMissed,
    async run(name) {
      caseName = name;
      ended = false;
      try {
        await cases[name]();
      } catch (error) {
        log("STOPPED", { case: caseName, stage, reason: reasonOf(error) });
        throw error;
      }
    },
    async close() {
      return (ended = await closeApp().catch(() => false));
    },
    clean() {
      if (profile) fs.rmSync(profile.root, { recursive: true, force: true, maxRetries: 3 });
      profile = undefined;
    },
  });
/** `after` is the part that has to be over and green before this one starts, on the same Mac. */
const phases = {
  unit: { version: "new", names: [] },
  looks: { version: "new", names: ["still", "compare", "mac", "choice", "settings"] },
  chat: { version: "new", names: ["chat"], after: "looks" },
  plain: { version: "none", names: ["plain"], after: "chat" },
  "plain-chat": { version: "none", names: ["plainSolarized"] },
  old: { version: "old", names: ["old", "oldRepo"], after: "plain-chat" },
  windows: { version: "new", names: ["light", "inline", "paper", "files", "draft"] },
  themes: { version: "new", names: ["repo", "quiet", "solarized"], after: "plain-chat" },
  "levels-before": { version: "before", names: ["levelsBefore"] },
  levels: { version: "new", names: ["levels", "levelsSetting", "levelsAgents"], after: "levels-before" },
};
try {
  assert.equal(process.env.GITHUB_ACTIONS, "true");
  assert.equal(process.getegid(), 4321);
  assert(!process.env.GITHUB_TOKEN && !process.env.GH_TOKEN);
  assert(Object.hasOwn(phases, phase));
  assert(isTheOne());
  assert.deepEqual(unknownQuestions(src), []);
  const { names, after, version: wanted } = phases[phase];
  // Written only when a part had passed and its app had certainly ended.
  if (after) assert.equal(fs.readFileSync(join(out, after + ".ok"), "utf8"), after);
  change(wanted);
  verifyBuild();
  if (phase === "unit") {
    unitTests();
    ended = true;
  } else if (!(await runAll(names))) failed = true;
  if (!failed && ended) {
    save(phase + "-patch", { phase, version, patch: versions[version].sha, vscode: vscode.commit });
    fs.writeFileSync(join(out, phase + ".ok"), phase, { flag: "wx" });
    log("PHASE_OK", { phase });
  }
} catch (error) {
  failed = true;
  if (error instanceof IdentityError) log("IDENTITY", { phase, result: error.code, ...error.fields });
  log("FAILED", { phase, stage, reason: reasonOf(error), line: lineOf(error) });
}
process.exitCode = failed || !ended ? 1 : 0;
