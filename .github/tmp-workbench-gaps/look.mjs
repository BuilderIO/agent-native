// Opens My Code signed out with a made-up project in high contrast, with the look's setting on, and without the mod.
// Runs only inside the offline firewall group on a disposable GitHub Mac. Sends no message and signs in nowhere.
// The public log gets fixed names, numbers and yes or no. Everything written here stays on the runner: stage.mjs later
// picks the named pictures of a phase that passed. The parts that start the app, click and close it are the look check's.
// Two Macs each run two phases. A stop on one says nothing about the other.
//   contrast:    the change from the look to high contrast and back, a start in both high contrast themes, and real
//                clicks in the light theme
//   plain:       after contrast: the same measures and the clicks on the panel's button without the mod
//   moves:       the real mouse moves both windows, first in VS Code's own look, and clicks the Agents window's buttons
//   moves-plain: after moves: the same two drags without the mod
// After the first gesture that isn't clearly right, nothing is pressed anymore on that Mac, in no phase.
// This second run leaves out the unit test and the real clicks in the dark theme. Both passed on the same patch.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { sandboxed, trustOnly } from "../tmp-chat-standin/trust.ts";
import { IdentityError, plainGit, verifySource } from "./identity.mjs";
import { armButton, barButtons, layout, panelButton } from "./layout.mjs";
import { size } from "./media.mjs";
import { armPress, describe, disarmPress, dragMarks, facts, notices, pressEvents } from "./page.mjs";
import { Stopped, clickButton, clickButtons, moveAndReturn } from "./press.mjs";
import { makeProject } from "./project.mjs";
import { Programs, Unsafe, answer, fixed } from "./rules.mjs";
import { lineOf, runCases, until } from "./runner.mjs";
import { Session } from "./session.mjs";
import { contrastRules, edges, heights, likePlain, sameLayout } from "./verdict.mjs";

const [phase, srcArg, outArg, patchArg, , mouse] = process.argv.slice(2);
const src = fs.realpathSync(srcArg);
const out = fs.realpathSync(outArg);
const patch = resolve(patchArg);
const { mod, vscode } = JSON.parse(
  fs.readFileSync(
    join(import.meta.dirname, "../tmp-chat-local-model/config.json"),
    "utf8",
  ),
);
const program = join(src, ".build/electron/My Code.app/Contents/MacOS/My Code");
const editorRoot = ".monaco-workbench:not(.agent-sessions-workbench)";
const agentsRoot = ".monaco-workbench.agent-sessions-workbench";
const themes = {
  dark: { setting: "Default High Contrast", name: "hc-black" },
  light: { setting: "Default High Contrast Light", name: "hc-light" },
};

let app;
let profile;
let caseName = "";
let stage = "START";
let failed = false;

const log = (code, fields = {}) => {
  console.log(JSON.stringify({ code, ...fields }));
};
const check = (name, ok, fields = {}) => {
  if (!ok) failed = true;
  log("CHECK", { case: caseName, name, ok: !!ok, ...fields });
  return !!ok;
};
/** The mouse helpers and the app of the case that runs. */
const session = new Session({
  log,
  programs: () => new Programs(),
  closeApp: async () => !profile || closeApp(),
});
/** The build must be VS Code's pinned source, with exactly the published patch or without it. */
function verifyBuild(patched) {
  stage = "BUILD_IDENTITY";
  verifySource({
    src,
    commit: vscode.commit,
    patch: patched && patch,
    sha: mod.patchSha256,
    index: join(out, "verify-index-" + phase),
    product: vscode.productIdentity,
  });
  for (const file of [
    "workbench/workbench.common.main.js",
    "sessions/sessions.common.main.js",
  ])
    assert.equal(
      fs
        .readFileSync(join(src, "out/vs", file), "utf8")
        .includes("/contrib/skin/"),
      patched,
    );
}

const save = (name, value) => fs.writeFileSync(join(out, name + ".json"), JSON.stringify(value), { flag: "wx" });
/** What an earlier part saved, or nothing when that part didn't get there. */
const saved = (name) => {
  try {
    return JSON.parse(fs.readFileSync(join(out, name + ".json"), "utf8"));
  } catch {}
};

function removeMod() {
  stage = "REMOVE_MOD";
  execFileSync("/usr/bin/git", ["apply", "--reverse", patch], {
    cwd: src,
    stdio: "ignore",
    env: { PATH: "/usr/bin:/bin", ...plainGit },
  });
  const start = Date.now();
  // Behind the firewall like everything here. Only the client's changed files are compiled.
  execFileSync(
    process.execPath,
    ["build/next/build-fast.ts", "--client-only"],
    {
      cwd: src,
      stdio: "ignore",
      timeout: 10 * 60_000,
    },
  );
  log("MOD_REMOVED", { seconds: Math.round((Date.now() - start) / 1000) });
}

const write = (file, value) => {
  fs.mkdirSync(dirname(file), { recursive: true });
  fs.writeFileSync(file, value, { flag: "wx" });
};

function makeProfile({ look, theme }) {
  const root = fs.realpathSync(fs.mkdtempSync("/tmp/cs-"));
  const work = join(root, "tide-clock");
  const home = join(root, "home");
  for (const dir of [home, join(root, "tmp")]) fs.mkdirSync(dir);
  makeProject(work);
  const settings = {
    "workbench.skin": look, // Without the mod nothing is written for it.
    "workbench.colorTheme": theme && themes[theme].setting,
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
  const stores = ["data", "agents-data"].map((dir) =>
    join(root, dir, "User/settings.json"),
  );
  for (const file of stores) write(file, JSON.stringify(settings, null, 2));
  trustOnly(join(root, "shared"), work);
  return { root, work, env, settings, stores };
}

/** What press.mjs needs to use the real mouse on one window. Only fixed codes and numbers come back. */
async function hand(page, id) {
  const window = await app.browserWindow(page);
  await app.evaluate(({ app }) => app.focus({ steal: true }));
  await window.evaluate((w) => w.focus());
  await delay(500);
  return {
    wait: delay,
    bounds: () => window.evaluate((w) => w.getBounds()),
    arm: (point, act) => page.evaluate(armPress, { point, act }),
    events: () => page.evaluate(pressEvents),
    disarm: () => page.evaluate(disarmPress),
    async press(b, point, by) {
      const numbers = [id, app.process().pid, b.x, b.y, b.width, b.height, ...point, ...by];
      const result = await session.press(mouse, numbers.map(String), 8000);
      if (!result) return { code: "TIMEOUT" };
      const { code } = answer(result);
      if (code !== "OK") return { code };
      const { movedX, movedY } = JSON.parse(result.out);
      return { code, movedX, movedY };
    },
  };
}
/** Runs one part with the real mouse. Anything unexpected is logged as a fixed code and ends the input and the case. */
async function byHand(name, fields, part) {
  stage = "MOUSE";
  try {
    await part();
  } catch (error) {
    const known = error instanceof Stopped || error instanceof Unsafe;
    check(name, false, { ...fields, result: known ? fixed(error.code) : "FAILED", button: error.button, seen: error.seen });
    try {
      await session.halt();
    } finally {
      save("no-more-input", true); // For the phase without the mod too.
    }
    throw error;
  }
  check(name, true, fields);
}
/** Input ended when something unclear happened before, in this phase or the one before it. */
const mouseAllowed = () => check("mouse_still_allowed", !saved("no-more-input"));
/** Drags the window at the point `at` or by a free point of its strip, and back. `like` is how far it has to go. */
async function moveBy(page, id, name, where, like) {
  await settle(page);
  const tools = await hand(page, id);
  const area = await app.evaluate(({ screen }) => screen.getPrimaryDisplay().workArea);
  const { spot } = await page.evaluate(dragMarks, where);
  log("SPOT", { case: caseName, name, ...spot });
  let moved;
  await byHand(name + "_moves_window", {}, async () => {
    if (!spot) throw new Stopped("NO_STRIP");
    if (!spot.dragArea) throw new Stopped("NOT_A_DRAG_AREA");
    moved = await moveAndReturn(tools, spot.point, { area, like, note: (one) => log("DRAG", { case: caseName, name, ...one }) });
  });
  return { at: spot.point, moved };
}
/** A real click on every button at the top of the Agents window in the look. None of them acts. */
async function clickTop(page, id, name) {
  const { buttons, disabled, covered } = await page.evaluate(dragMarks, { height: 40 });
  const tools = await hand(page, id);
  await byHand(name + "_buttons_pressed", { buttons: buttons.length, disabled, covered }, async () => {
    const missed = await clickButtons(tools, buttons);
    check(name + "_buttons_get_clicks", !missed.length, { missed });
  });
}

/** Changes a setting the way the Settings editor does: in the file, while the app runs. */
function setSetting(name, value) {
  profile.settings[name] = value; // Nothing is written for undefined, so that brings the default back.
  for (const file of profile.stores) {
    fs.writeFileSync(file + ".next", JSON.stringify(profile.settings, null, 2));
    fs.renameSync(file + ".next", file);
  }
}

async function findWindow(selector, known = []) {
  const page = await until(async () => {
    for (const w of app.windows())
      if (!known.includes(w) && (await w.locator(selector).isVisible()))
        return w;
  }, 90_000);
  page.setDefaultTimeout(15_000);
  return page;
}
async function sizeWindow(page) {
  const { x, y } = await app.evaluate(
    ({ screen }) => screen.getPrimaryDisplay().workArea,
  );
  const window = await app.browserWindow(page);
  const id = await window.evaluate(
    (w, bounds) => {
      w.setBounds(bounds);
      return w.getMediaSourceId();
    },
    { x, y, ...size },
  );
  const actual = await until(async () => {
    const now = await page.evaluate(() => [innerWidth, innerHeight]);
    return now[0] === size.width && now[1] === size.height && now;
  }, 5000).catch(() => page.evaluate(() => [innerWidth, innerHeight]));
  check("window_size", actual[0] === size.width && actual[1] === size.height, {
    width: actual[0],
    height: actual[1],
  });
  return Number(id.split(":")[1]);
}

async function launch(options) {
  stage = "PROFILE";
  profile = makeProfile(options);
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
      "--user-data-dir",
      join(root, "data"),
      "--extensions-dir",
      join(root, "extensions"),
      "--agents-user-data-dir",
      join(root, "agents-data"),
      "--agents-extensions-dir",
      join(root, "agents-ext"),
      "--shared-data-dir",
      join(root, "shared"),
      "--agent-plugins-dir",
      join(root, "plugins"),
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
      "--log",
      "off",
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
  stage = "WINDOW";
  const page = await findWindow(editorRoot);
  stage = "SANDBOX";
  assert(await sandboxed(app));
  const id = await sizeWindow(page);
  await ready(page);
  return { page, id };
}
async function ready(page) {
  stage = "EDITOR";
  await page
    .locator(".part.editor .view-line")
    .filter({ hasText: "readTide" })
    .first()
    .waitFor({ timeout: 60_000 });
  await page
    .locator(".explorer-folders-view .monaco-list-row")
    .filter({ hasText: "README.md" })
    .waitFor({ timeout: 30_000 });
  await settle(page);
}
/** Waits until the page looks the same for two seconds. */
async function settle(page, ms = 25_000) {
  await page.mouse.move(size.width / 2, 3);
  let last = "";
  let same = 0;
  for (const end = Date.now() + ms; same < 4 && Date.now() < end; ) {
    await delay(500);
    const now = JSON.stringify(await page.evaluate(describe));
    same = now === last ? same + 1 : 0;
    last = now;
  }
  return same >= 4;
}

/** Stops unless this is one of the launched app's windows, on the made-up project, with no prompt or notice on it. */
async function quiet(page) {
  const open = app.windows();
  const seen = await page.evaluate(notices);
  const ours =
    open.includes(page) &&
    open.length === (profile.agents ? 2 : 1) &&
    seen.window === (page === profile.agents ? "agents" : "editor");
  if (ours && seen.fixture && !seen.count) return;
  log("NOT_QUIET", {
    case: caseName,
    stage,
    ours,
    fixture: seen.fixture,
    notices: seen.count,
  });
  throw Error("not quiet");
}

/** One picture of the page. It leaves the runner only when the whole phase passed. */
async function shot(page, view) {
  stage = "PICTURE_" + view.toUpperCase();
  await page.bringToFront();
  const still = await settle(page);
  await quiet(page);
  await page.screenshot({ path: join(out, `${caseName}-${view}.png`) });
  await quiet(page);
  log("PICTURE", { case: caseName, view, still });
}

async function palette(page, title) {
  await page.keyboard.press("Meta+Shift+p");
  await page.locator(".quick-input-widget input:visible").first().fill(">" + title);
  await page
    .locator(".quick-input-list .monaco-list-row:visible")
    .filter({ hasText: title })
    .first()
    .click();
}
const lookIs = (page, on) =>
  until(
    () =>
      page.evaluate(
        (expected) =>
          document
            .querySelector(".monaco-workbench")
            .classList.contains("skin") === expected,
        on,
      ),
    15_000,
  );

async function openAgents(page, on) {
  stage = "OPEN_AGENTS";
  const known = app.windows();
  if (on) await page.locator(".frame-agents:visible").click();
  else await palette(page, "Open Agents Window");
  const agents = await findWindow(agentsRoot, known);
  profile.agents = agents;
  const id = await sizeWindow(agents);
  await agents
    .locator(".new-chat-widget-container:visible")
    .first()
    .waitFor({ timeout: 40_000 });
  return { agents, id };
}
const look = (page) => page.evaluate(layout, [panelButton, barButtons]);
/** High contrast reached the window, or the look is back. */
const themeIs = (page, name) =>
  until(async () => (await look(page)).theme === name, 20_000);
/** Where everything is once the window has come to rest. Run arrives a moment after the project. */
async function measure(page, view) {
  stage = "MEASURE_" + view.toUpperCase();
  await page.bringToFront();
  if (view === "agents") await until(async () => (await page.evaluate(facts)).run !== "none", 15_000).catch(() => {});
  log("AT_REST", { case: caseName, view, still: await settle(page) });
  return look(page);
}
/** The rules for high contrast in one window, each with its own line in the log. */
async function checkContrast(page, view, theme, now) {
  const { leftovers, run } = await page.evaluate(facts);
  for (const [name, ok] of Object.entries(contrastRules(view, themes[theme].name, now, { leftovers, run })))
    check(`${view}_${name}`, ok === true);
  log("MEASURED", {
    case: caseName,
    view,
    bar: now.bar[3],
    edges: edges(now),
    leftovers,
    run,
    runButtons: now.run.count,
    panelButtons: now.panel.count,
    parts: Object.keys(now.parts).length,
    ...barFacts(now),
  });
}
/** Which buttons at the top are cut off, covered or can't be used right now: numbers from the left and icon names. */
function barFacts({ buttons }) {
  const list = (test) => buttons.filter(test).map(({ number, name }) => ({ number, name }));
  return {
    buttons: buttons.length,
    cutOff: list((one) => !one.whole),
    covered: list((one) => one.usable && !one.reached),
    disabled: list((one) => !one.usable),
  };
}
/** A real click on every button at the top that can be used. None of them acts. */
async function clickBar(page, id, view) {
  const tools = await hand(page, id);
  tools.arm = (point) => page.evaluate(armButton, [point, barButtons]);
  const usable = (await look(page)).buttons.filter((one) => one.usable);
  await byHand(view + "_bar_pressed", { buttons: usable.length }, async () => {
    const missed = await clickButtons(tools, usable);
    check(view + "_bar_buttons_get_clicks", !missed.length, { missed });
  });
}
/** Two real clicks on VS Code's own button: the panel opens, and closes again. */
async function clickPanel(page, id, view) {
  const tools = await hand(page, id);
  const shown = async () => "workbench.parts.panel" in (await look(page)).parts;
  const fields = { clicks: 0 }; // How many were begun. The first opens the panel, the second closes it.
  const part = async () => {
    if (await shown()) throw new Stopped("PANEL_ALREADY_OPEN");
    for (const open of [true, false]) {
      const { panel } = await look(page);
      if (panel.count !== 1 || !panel.reached || !panel.usable) throw new Stopped("NO_PANEL_BUTTON");
      fields.clicks++;
      await clickButton(tools, panel.point, { act: panelButton });
      await until(async () => (await shown()) === open, 8000).catch(() => {
        throw new Stopped(open ? "PANEL_NOT_OPENED" : "PANEL_NOT_CLOSED");
      });
      await tools.disarm();
      await delay(1500); // Not a double-click.
    }
  };
  await byHand(view + "_panel_click", fields, () =>
    part().catch(async (error) => {
      fields.shown = await shown().catch(() => null); // Only looks. No press follows.
      throw error;
    }),
  );
}

/** A start in one high contrast theme with the look's setting on. Nothing is pressed with the real mouse. */
const contrast = (theme, after) => async () => {
  const { page } = await launch({ look: true, theme });
  await themeIs(page, themes[theme].name);
  const editor = await measure(page, "editor");
  save(caseName + "-editor", editor);
  await checkContrast(page, "editor", theme, editor);
  await shot(page, "editor");
  const { agents } = await openAgents(page, false);
  await themeIs(agents, themes[theme].name);
  const other = await measure(agents, "agents");
  save(caseName + "-agents", other);
  await checkContrast(agents, "agents", theme, other);
  await shot(agents, "agents");
  for (const [view, now] of after ? [["editor", editor], ["agents", other]] : []) {
    const { same, ...fields } = sameLayout(saved(`${after}-${view}`), now);
    check(`${view}_as_after_${after}`, same, fields);
  }
};
const cases = {
  light: contrast("light"),
  dark: contrast("dark", "switched"),

  /** The windows are moved by their title bars: first in VS Code's own look, then in ours at the same point. */
  async moves() {
    const { page, id } = await launch({ look: false });
    await lookIs(page, false);
    const setLook = async (on, ...windows) => {
      stage = on ? "LOOK_ON" : "LOOK_OFF";
      setSetting("workbench.skin", on);
      for (const one of windows) await lookIs(one, on);
    };
    // Left of VS Code's search field, where both looks have only the empty bar.
    const editor = await moveBy(page, id, "editor_standard", { from: 180, to: 400, height: 32 });
    save("standard-editor", editor); // VS Code without the mod is dragged at the same points later.
    await setLook(true, page);
    await moveBy(page, id, "editor_look", { at: editor.at }, editor.moved);
    await moveBy(page, id, "editor_look_middle", { from: 90, to: 1440 }, editor.moved);

    await setLook(false, page);
    const { agents, id: agentsId } = await openAgents(page, false);
    await lookIs(agents, false);
    const chat = await moveBy(agents, agentsId, "agents_standard", { from: 290, to: 430, height: 32 });
    save("standard-agents", chat);
    await setLook(true, page, agents);
    await moveBy(agents, agentsId, "agents_look", { at: chat.at }, chat.moved);
    await moveBy(agents, agentsId, "agents_look_side_bar", { from: 90, to: 260 }, chat.moved);
    await moveBy(agents, agentsId, "agents_look_chat", { from: 300, to: 1440 }, chat.moved);
    await clickTop(agents, agentsId, "agents_look");
    // One of them for real: the search button at the top left opens its list.
    const searchButton = ".part.titlebar .left-toolbar-container .action-label.codicon-search";
    const search = await agents.locator(searchButton).boundingBox();
    const list = agents.locator(".quick-input-widget:visible");
    const tools = await hand(agents, agentsId);
    await byHand("agents_search_opens", {}, async () => {
      const middle = [search.x + search.width / 2, search.y + search.height / 2];
      await clickButton(tools, middle.map(Math.round), { act: searchButton });
      await list.waitFor({ timeout: 5000 });
      await tools.disarm();
    });
    await agents.keyboard.press("Escape");
    await list.waitFor({ state: "hidden", timeout: 5000 });
    // Without the side bar, the chat column alone has to move the window.
    stage = "HIDE_SIDE_BAR";
    await agents.keyboard.press("Meta+b");
    const hidden = await until(async () => !(await agents.evaluate(facts)).sidebar, 5000).then(() => true, () => false);
    check("agents_side_bar_hidden", hidden);
    assert(hidden);
    await moveBy(agents, agentsId, "agents_no_side_bar", { from: 300, to: 1440 }, chat.moved);
    await clickTop(agents, agentsId, "agents_no_side_bar");
  },

  /** VS Code without the mod moves as far as our build did with the look off, at the same two points. */
  async plainMoves() {
    if (!mouseAllowed()) return;
    const standard = { editor: saved("standard-editor"), agents: saved("standard-agents") };
    const known = check("standard_drags_known", standard.editor && standard.agents);
    assert(known);
    const { page, id } = await launch({});
    await moveBy(page, id, "editor_plain", { at: standard.editor.at }, standard.editor.moved);
    const { agents, id: agentsId } = await openAgents(page, false);
    await moveBy(agents, agentsId, "agents_plain", { at: standard.agents.at }, standard.agents.moved);
  },

  /** The real clicks in the light high contrast theme. The panel's button of the Agents window comes last. */
  async clicks() {
    const { page, id } = await launch({ look: true, theme: "light" });
    await themeIs(page, themes.light.name);
    const { agents, id: agentsId } = await openAgents(page, false);
    await themeIs(agents, themes.light.name);
    for (const [view, one, windowId] of [["editor", page, id], ["agents", agents, agentsId]]) {
      await settle(one);
      await clickBar(one, windowId, view);
      await clickPanel(one, windowId, view);
    }
  },

  /** From the look to high contrast and back while both windows are open. Nothing is pressed with the real mouse. */
  async switched() {
    const { page } = await launch({ look: true });
    await lookIs(page, true);
    const { agents } = await openAgents(page, true);
    await lookIs(agents, true);
    const windows = { editor: page, agents };
    const start = {};
    for (const [view, one] of Object.entries(windows)) start[view] = await measure(one, view);

    stage = "TO_CONTRAST";
    setSetting("workbench.colorTheme", themes.dark.setting);
    for (const one of Object.values(windows)) await themeIs(one, themes.dark.name);
    for (const [view, one] of Object.entries(windows)) {
      const now = await measure(one, view);
      await checkContrast(one, view, "dark", now);
      save("switched-" + view, now); // The dark start compares itself with this.
      await shot(one, view);
    }

    stage = "TO_LOOK";
    caseName = "back";
    setSetting("workbench.colorTheme", undefined);
    for (const one of Object.values(windows)) await lookIs(one, true);
    for (const [view, one] of Object.entries(windows)) {
      const { same, ...fields } = sameLayout(await measure(one, view), start[view]);
      check(view + "_as_before", same, fields);
      await shot(one, view);
    }
  },

  /** VS Code without the mod in both themes: the numbers to compare with, one picture, and the same clicks on its button. */
  async plain() {
    const { page, id } = await launch({ theme: "dark" });
    await themeIs(page, themes.dark.name);
    const { agents, id: agentsId } = await openAgents(page, false);
    for (const theme of ["dark", "light"]) {
      setSetting("workbench.colorTheme", themes[theme].setting);
      for (const [view, one] of [["editor", page], ["agents", agents]]) {
        await themeIs(one, themes[theme].name);
        const now = await measure(one, view);
        const plain = now.bar[3];
        const ours = saved(`${theme}-${view}`);
        const setting = ours?.bar[3];
        check(`${view}_${theme}_heights_as_known`, plain === heights[view].plain && setting === heights[view].setting);
        // Never "same" without two numbers. The known difference is written down here on every run.
        log("TITLE_BAR_HEIGHT", { view, theme, plain, setting: setting ?? null, same: setting === plain });
        log("PLAIN_BAR", { view, theme, edges: edges(now), ...barFacts(now) });
        for (const [name, ok] of Object.entries(likePlain(ours, now))) check(`${view}_${theme}_${name}_as_in_plain`, ok);
      }
      if (theme === "dark") await shot(agents, "agents");
    }
    if (!mouseAllowed()) return;
    // Last, so that a stop here can't take away any of the numbers above.
    for (const theme of ["light", "dark"]) {
      setSetting("workbench.colorTheme", themes[theme].setting);
      for (const [view, one, windowId] of [["editor", page, id], ["agents", agents, agentsId]]) {
        await themeIs(one, themes[theme].name);
        await settle(one);
        await clickPanel(one, windowId, `${view}_${theme}`);
      }
    }
  },
};

/** True only when the app has ended and no process still names this case's throwaway folder. */
async function closeApp() {
  if (app) {
    const child = app.process();
    const ended = () => child.exitCode !== null || child.signalCode !== null;
    await Promise.race([
      app.close().catch(() => {}),
      delay(10_000, undefined, { ref: false }),
    ]);
    if (!ended()) child.kill("SIGKILL");
    await until(ended, 5000);
    app = undefined;
  }
  await until(
    () =>
      !execFileSync("/bin/ps", ["-axwwo", "command="], {
        encoding: "utf8",
        maxBuffer: 64 * 1024 ** 2,
      }).includes(profile.root),
    10_000,
  );
  return true;
}
const runAll = (names) =>
  runCases(names, {
    log,
    async run(name) {
      caseName = name;
      session.begin();
      try {
        await cases[name]();
      } catch (error) {
        log("STOPPED", { case: caseName, stage });
        throw error;
      }
    },
    close: () => session.close(),
    clean() {
      if (profile)
        fs.rmSync(profile.root, { recursive: true, force: true, maxRetries: 3 });
      profile = undefined;
    },
  });
/** `after` is the phase that has to be over, with the mod, before this one takes the mod out. */
const phases = {
  contrast: { names: ["switched", "dark", "light", "clicks"] },
  plain: { names: ["plain"], after: "contrast" },
  moves: { names: ["moves"] },
  "moves-plain": { names: ["plainMoves"], after: "moves" },
};
try {
  assert.equal(process.env.GITHUB_ACTIONS, "true");
  assert.equal(process.getegid(), 4321);
  assert(!process.env.GITHUB_TOKEN && !process.env.GH_TOKEN);
  assert(Object.hasOwn(phases, phase));
  const { names, after } = phases[phase];
  if (after) {
    // Written only when the helpers and the app of the phase before had certainly ended.
    if (!check(after + "_ended", fs.existsSync(join(out, after + ".ended")))) throw Error("still there");
    removeMod();
  }
  verifyBuild(!after);
  if (!(await runAll(names))) failed = true;
  if (!failed) {
    fs.writeFileSync(join(out, phase + ".ok"), phase, { flag: "wx" });
    log("PHASE_OK", { phase });
  }
} catch (error) {
  failed = true;
  if (error instanceof IdentityError)
    log("IDENTITY", { phase, result: error.code, ...error.fields });
  log("FAILED", { phase, stage, line: lineOf(error) });
}
if (!session.ended) failed = true;
else fs.writeFileSync(join(out, phase + ".ended"), phase, { flag: "wx" });
process.exitCode = failed ? 1 : 0;
