// Opens My Code signed out with a made-up project in high contrast, with the look's setting on, and without the mod.
// Runs only inside the offline firewall group on a disposable GitHub Mac. Sends no message and signs in nowhere.
// The public log gets fixed names, numbers and yes or no. Everything written here stays on the runner: stage.mjs later
// picks the named pictures of a phase that passed. The parts that start the app, click and close it are the look check's.
//   unit:     VS Code's test of the panel's button, on the code with the mod
//   contrast: both high contrast themes in both windows, and the change from the look and back
//   plain:    the same test and the same measures without the mod
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { sandboxed, trustOnly } from "../tmp-chat-standin/trust.ts";
import { IdentityError, plainGit, verifySource } from "./identity.mjs";
import { armButton, barButtons, layout, panelButton } from "./layout.mjs";
import { size } from "./media.mjs";
import { armPress, describe, disarmPress, facts, notices, pressEvents } from "./page.mjs";
import { Stopped, clickButton, clickButtons } from "./press.mjs";
import { makeProject } from "./project.mjs";
import { read } from "./report.mjs";
import { Programs, Unsafe, answer, fixed } from "./rules.mjs";
import { lineOf, runCases, until } from "./runner.mjs";
import { Session } from "./session.mjs";
import { compareFailures, contrastRules, heights, judge, sameLayout } from "./verdict.mjs";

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

/** VS Code's test file about the buttons at the top, whole. Without the mod it is VS Code's own version of that file. */
function unitTest() {
  stage = "UNIT_TEST";
  const file = "vs/sessions/test/browser/layoutActions.test";
  const home = fs.realpathSync(fs.mkdtempSync("/tmp/cs-"));
  const tests = spawnSync(
    program,
    [
      "test/unit/electron/index.js",
      "--use-mock-keychain",
      "--password-store=basic",
      "--reporter",
      "full-json-stream",
      "--run",
      `src/${file}.ts`,
    ],
    {
      cwd: src,
      env: {
        HOME: home,
        CFFIXED_USER_HOME: home,
        TMPDIR: home,
        PATH: dirname(process.execPath) + ":/usr/bin:/bin:/usr/sbin:/sbin",
        LANG: "en_US.UTF-8",
      },
      encoding: "utf8",
      timeout: 4 * 60_000,
      killSignal: "SIGKILL",
      maxBuffer: 512 * 1024 ** 2,
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  fs.rmSync(home, { recursive: true, force: true, maxRetries: 3 });
  let report;
  try {
    report = read(tests.stdout ?? "");
  } catch (error) {
    check("unit_report", false, { result: fixed(error.message), status: tests.status });
    return;
  }
  const verdict = judge(
    report,
    fs.readFileSync(join(src, "src", file + ".ts"), "utf8"),
    fs.readFileSync(join(src, "out", file + ".js"), "utf8"),
  );
  log(phase === "unit" ? "UNIT_WITH_MOD" : "UNIT_WITHOUT_MOD", {
    status: tests.status,
    passed: report.passed.length,
    failed: report.failed.length,
    failures: verdict.failures,
  });
  // Zero only without failures, or the report and the program disagree.
  check("unit_report", (tests.status === 0) === (report.failed.length === 0));
  return verdict;
}
function unitWithMod() {
  const verdict = unitTest();
  if (!verdict) return;
  // One test of VS Code's. Our two cases are two rows in it.
  for (const { case: row, result } of verdict.cases) check("panel_test_row_" + row, result === "PASSED", { result });
  log("PANEL_TEST", { tests: 1, rows: verdict.cases.length, passedRows: verdict.cases.filter((one) => one.result === "PASSED").length });
  check("unit_file_green", !verdict.failures.length);
  save("unit", verdict.failures);
}
/**
 * A failure with the mod stays a failure. This says for each one whether VS Code's own code has it too. Failures of
 * VS Code's own code are reported here and don't turn the run red.
 */
function unitWithoutMod() {
  const verdict = unitTest();
  const before = saved("unit");
  check("unit_compared", !!verdict && !!before);
  if (!verdict || !before) return;
  log("UNIT_COMPARISON", { required: false, ...compareFailures(before, verdict.failures) });
}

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
    await session.halt();
    throw error;
  }
  check(name, true, fields);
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
  await byHand(view + "_panel_click", {}, async () => {
    if (await shown()) throw new Stopped("PANEL_ALREADY_OPEN");
    for (const open of [true, false]) {
      const { panel } = await look(page);
      if (panel.count !== 1 || !panel.reached || !panel.usable) throw new Stopped("NO_PANEL_BUTTON");
      await clickButton(tools, panel.point, { act: panelButton });
      await until(async () => (await shown()) === open, 8000).catch(() => {
        throw new Stopped(open ? "PANEL_NOT_OPENED" : "PANEL_NOT_CLOSED");
      });
      await tools.disarm();
      await delay(1500); // Not a double-click.
    }
  });
}

/** A start in one high contrast theme with the look's setting on. */
const contrast = (theme) => async () => {
  const { page, id } = await launch({ look: true, theme });
  await themeIs(page, themes[theme].name);
  const editor = await measure(page, "editor");
  save(caseName + "-editor", editor);
  await checkContrast(page, "editor", theme, editor);
  await shot(page, "editor");
  const { agents, id: agentsId } = await openAgents(page, false);
  await themeIs(agents, themes[theme].name);
  const other = await measure(agents, "agents");
  save(caseName + "-agents", other);
  await checkContrast(agents, "agents", theme, other);
  await shot(agents, "agents");
  for (const [view, one, windowId] of [["agents", agents, agentsId], ["editor", page, id]]) {
    await clickBar(one, windowId, view);
    await clickPanel(one, windowId, view);
  }
};
const cases = {
  dark: contrast("dark"),
  light: contrast("light"),

  /** From the look to high contrast and back while both windows are open. */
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
      const { same, ...fields } = sameLayout(now, saved("dark-" + view));
      check(view + "_as_after_a_start", same, fields);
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

  /** VS Code without the mod in both themes: the numbers to compare with, and one picture. */
  async plain() {
    const { page } = await launch({ theme: "dark" });
    await themeIs(page, themes.dark.name);
    const { agents } = await openAgents(page, false);
    for (const theme of ["dark", "light"]) {
      setSetting("workbench.colorTheme", themes[theme].setting);
      for (const [view, one] of [["editor", page], ["agents", agents]]) {
        await themeIs(one, themes[theme].name);
        const now = await measure(one, view);
        const plain = now.bar[3];
        const setting = saved(`${theme}-${view}`)?.bar[3];
        check(`${view}_${theme}_heights_as_known`, plain === heights[view].plain && setting === heights[view].setting);
        // Never "same" without two numbers. The known difference is written down here on every run.
        log("TITLE_BAR_HEIGHT", { view, theme, plain, setting: setting ?? null, same: setting === plain });
        log("PLAIN_BAR", { view, theme, ...barFacts(now) });
      }
      if (theme === "dark") await shot(agents, "agents");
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
try {
  assert.equal(process.env.GITHUB_ACTIONS, "true");
  assert.equal(process.getegid(), 4321);
  assert(!process.env.GITHUB_TOKEN && !process.env.GH_TOKEN);
  assert(["unit", "contrast", "plain"].includes(phase));
  if (phase === "unit") {
    verifyBuild(true);
    unitWithMod();
  } else if (phase === "contrast") {
    verifyBuild(true);
    if (!(await runAll(["dark", "light", "switched"]))) failed = true;
  } else {
    // Written only when the helpers and the app of the phase before had certainly ended.
    if (!check("contrast_ended", fs.existsSync(join(out, "contrast.ended")))) throw Error("contrast");
    removeMod();
    verifyBuild(false);
    unitWithoutMod();
    if (!(await runAll(["plain"]))) failed = true;
  }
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
if (phase !== "unit" && !session.ended) failed = true;
if (phase === "contrast" && session.ended) fs.writeFileSync(join(out, "contrast.ended"), phase, { flag: "wx" });
process.exitCode = failed ? 1 : 0;
