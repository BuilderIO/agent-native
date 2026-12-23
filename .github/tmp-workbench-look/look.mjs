// Opens My Code signed out with a made-up project, follows the look check step by step and takes the pictures.
// Runs only inside the offline firewall group on a disposable GitHub Mac. Sends no message and signs in nowhere.
// The public log gets fixed names, numbers and yes or no. Everything written here stays on the runner: stage.mjs later
// picks the named pictures of a phase that passed.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { sandboxed, trustOnly } from "../tmp-chat-standin/trust.ts";
import { IdentityError, plainGit, verifySource } from "./identity.mjs";
import { absent, captures, size, titles, views, widths } from "./media.mjs";
import {
  addAnswer,
  answerButtons,
  armPress,
  chips,
  describe,
  disarmPress,
  dragMarks,
  emptyChat,
  facts,
  notices,
  openFile,
  pressEvents,
  reviewBar,
  setAgentPresent,
  titleBar,
  watchForLook,
} from "./page.mjs";
import { Stopped, clickButton, clickButtons, moveAndReturn } from "./press.mjs";
import { makeProject, reviewChanges } from "./project.mjs";
import { read } from "./report.mjs";
import { Programs, Unsafe, answer, fixed } from "./rules.mjs";
import { compare, lineOf, runCases, until } from "./runner.mjs";

const [phase, srcArg, outArg, patchArg, asks, mouse] = process.argv.slice(2);
const src = fs.realpathSync(srcArg);
const out = fs.realpathSync(outArg);
const patch = resolve(patchArg);
const { mod, vscode } = JSON.parse(
  fs.readFileSync(
    join(import.meta.dirname, "../tmp-chat-local-model/config.json"),
    "utf8",
  ),
);
const fullSize = size;
const editorRoot = ".monaco-workbench:not(.agent-sessions-workbench)";
const agentsRoot = ".monaco-workbench.agent-sessions-workbench";

let app;
let profile;
let caseName = "";
let stage = "START";
let failed = false;
/** The mouse helper's processes. Nothing is pressed after one of them didn't end. */
const programs = new Programs();
/** What the chat showed for the open file and a selection, by case. Stays on the runner. */
const chipsSeen = {};
/** The text of the empty chat, by case. Stays on the runner. */
const emptySeen = {};

const log = (code, fields = {}) => {
  console.log(JSON.stringify({ code, ...fields }));
};
const check = (name, ok, fields = {}) => {
  if (!ok) failed = true;
  log("CHECK", { case: caseName, name, ok: !!ok, ...fields });
};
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

/** VS Code's own type check, and the unit tests of the files that the look changes here. Only counts and codes are logged. */
function unitTests() {
  stage = "TYPES";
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
  const home = fs.realpathSync(fs.mkdtempSync("/tmp/cs-"));
  const env = {
    HOME: home,
    CFFIXED_USER_HOME: home,
    TMPDIR: home,
    PATH: dirname(process.execPath) + ":/usr/bin:/bin:/usr/sbin:/sbin",
    LANG: "en_US.UTF-8",
  };
  const types = run(
    join(src, "node_modules/.bin/tsc"),
    ["--project", "./src/tsconfig.json", "--noEmit", "--skipLibCheck"],
  );
  const codes = [...types.stdout.matchAll(/error TS(\d+)/g)].map((m) => Number(m[1]));
  check("types", types.status === 0, {
    status: types.status,
    errors: codes.length,
    first: codes.slice(0, 5),
  });
  stage = "UNIT_TESTS";
  // Every test file that the mod changes or adds, and two that cover code it changes.
  const files = [
    ...new Set([
      ...[...fs.readFileSync(patch, "utf8").matchAll(/^\+\+\+ b\/(src\/\S+\.test\.ts)$/gm)].map((m) => m[1]),
      "src/vs/workbench/test/browser/parts/auxiliaryBarPart.test.ts",
      "src/vs/sessions/test/browser/titlebarPart.test.ts",
    ]),
  ];
  for (const file of files) assert(fs.existsSync(join(src, file)));
  const start = (list) =>
    run(join(src, ".build/electron/My Code.app/Contents/MacOS/My Code"), [
      "test/unit/electron/index.js",
      "--use-mock-keychain",
      "--password-store=basic",
      "--reporter",
      "full-json-stream",
      ...list.flatMap((file) => ["--run", file]),
    ]);
  const tests = start(files);
  let found = { passed: [], failed: [] };
  let problem;
  try {
    found = read(tests.stdout);
  } catch (error) {
    problem = fixed(error.message);
  }
  check("unit_tests", tests.status === 0 && !problem && found.passed.length > 100 && !found.failed.length, {
    status: tests.status,
    files: files.length,
    passing: found.passed.length,
    failing: found.failed.length,
    report: problem ?? "COMPLETE",
  });
  const titles = found.passed.map((test) => test.fullTitle ?? "");
  const wanted = [
    "comes back on every start at its width",
    "stays closed once closed",
    "is empty only without views",
    "the chips of the open file and the selection are visible and work (look: true)",
    "the chips of the open file and the selection are visible and work (look: false)",
    openFileTest,
  ];
  check("new_unit_tests_ran", wanted.every((title) => titles.some((full) => full.includes(title))));
  proveOpenFile(start);
  fs.rmSync(home, { recursive: true, force: true, maxRetries: 3 });
}

const openFileTest =
  "an open file gets the settings of the look when it goes on and VS Code's own when it goes off";
/**
 * Takes out the one condition that makes an open file read its settings again. Exactly the new test must fail then, because
 * nothing was applied, and everything must pass once the condition is back.
 */
function proveOpenFile(start) {
  stage = "PROOF";
  const path = "vs/workbench/browser/parts/editor/textEditor";
  const file = join(src, "src", path + ".ts");
  const own = fs.readFileSync(file, "utf8");
  const condition = " || SkinDefaults.applying";
  assert.equal(own.split(condition).length, 2);
  const built = () => fs.readFileSync(join(src, "out", path + ".js"), "utf8").includes("SkinDefaults.applying");
  const once = () => {
    const tests = start(["src/vs/workbench/contrib/skin/test/browser/skinDefaults.test.ts"]);
    try {
      return { status: tests.status, ...read(tests.stdout) };
    } catch (error) {
      return { status: tests.status, passed: [], failed: [], problem: fixed(error.message) };
    }
  };
  let without;
  try {
    fs.writeFileSync(file, own.replace(condition, ""));
    rebuild();
    assert(!built());
    without = once();
  } finally {
    fs.writeFileSync(file, own);
    rebuild();
  }
  assert(built());
  const [fault] = without.failed;
  check(
    "open_file_test_fails_without_fix",
    without.failed.length === 1 &&
      fault.title === openFileTest &&
      JSON.stringify(fault.actualJSON) === "[]" &&
      JSON.stringify(fault.expectedJSON) === '["look","standard"]',
    { status: without.status, passing: without.passed.length, failing: without.failed.length, report: without.problem ?? "COMPLETE" },
  );
  const again = once();
  check("open_file_test_passes_with_fix", again.status === 0 && !again.failed.length && again.passed.some((test) => test.title === openFileTest), {
    status: again.status,
    passing: again.passed.length,
    failing: again.failed.length,
    report: again.problem ?? "COMPLETE",
  });
  verifyBuild(true);
}

/** Behind the firewall like everything here. Only the client's changed files are compiled. */
function rebuild() {
  execFileSync(process.execPath, ["build/next/build-fast.ts", "--client-only"], {
    cwd: src,
    stdio: "ignore",
    timeout: 10 * 60_000,
  });
}

function removeMod() {
  stage = "REMOVE_MOD";
  execFileSync("/usr/bin/git", ["apply", "--reverse", patch], {
    cwd: src,
    stdio: "ignore",
    env: { PATH: "/usr/bin:/bin", ...plainGit },
  });
  const start = Date.now();
  rebuild();
  log("MOD_REMOVED", { seconds: Math.round((Date.now() - start) / 1000) });
}

const write = (file, value) => {
  fs.mkdirSync(dirname(file), { recursive: true });
  fs.writeFileSync(file, value, { flag: "wx" });
};

function makeProfile({ look, agents = true, standIn = false }) {
  const root = fs.realpathSync(fs.mkdtempSync("/tmp/cs-"));
  const work = join(root, "tide-clock");
  const home = join(root, "home");
  for (const dir of [home, join(root, "tmp")]) fs.mkdirSync(dir);
  makeProject(work);
  const settings = {
    "workbench.skin": look,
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
  if (!agents || standIn)
    settings["chat.agentHost.claudeAgent.enabled"] = false;
  if (!agents) settings["chat.agentHost.codexAgent.enabled"] = false;
  if (standIn) {
    // The same offline stand-in as the chat test, only to have an agent that takes the open file.
    const sdk = join(root, "sdk");
    const empty = join(root, "empty");
    fs.mkdirSync(empty);
    write(join(root, "audit/fixture"), "");
    const bin = join(
      sdk,
      "node_modules/@openai/codex-darwin-arm64/vendor/aarch64-apple-darwin/bin/codex",
    );
    write(
      bin,
      fs.readFileSync(
        join(import.meta.dirname, "../tmp-chat-standin/standin.cjs"),
      ),
    );
    fs.chmodSync(bin, 0o700);
    Object.assign(settings, {
      "chat.agentHost.codexAgent.sdkRoot": sdk,
      "chat.agentHost.codexAgent.codexHome": empty,
    });
    Object.assign(env, {
      CODEX_HOME: empty,
      VSCODE_AGENT_HOST_CLAUDE_AGENT_ENABLED: "false",
      VSCODE_AGENT_HOST_CODEX_SDK_ROOT: sdk,
    });
  }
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
      const result = await programs.run(mouse, numbers.map(String), 8000);
      if (!result) return { code: "TIMEOUT" };
      const { code } = answer(result);
      if (code !== "OK") return { code };
      const { movedX, movedY } = JSON.parse(result.out);
      return { code, movedX, movedY };
    },
  };
}
/** Runs one part with the real mouse. Anything unexpected is logged as a fixed code and ends the case. */
async function byHand(name, fields, part) {
  stage = "MOUSE";
  try {
    await part();
  } catch (error) {
    const known = error instanceof Stopped || error instanceof Unsafe;
    check(name, false, { ...fields, result: known ? fixed(error.code) : "FAILED", button: error.button, seen: error.seen });
    throw error;
  }
  check(name, true, fields);
}
/** Clicks every button at the top without letting it act, then moves the window by its free strips and back. */
async function pressTop(page, id, name, strips) {
  const tools = await hand(page, id);
  const found = [];
  for (const strip of strips)
    found.push(await page.evaluate(dragMarks, { ...strip, height: 40 }));
  const { buttons, disabled, covered } = found[0];
  await byHand(name + "_buttons_pressed", { buttons: buttons.length, disabled, covered }, async () => {
    // A button without its click is a fault of its own. The window is still where it was, so the strips are tried too.
    const missed = await clickButtons(tools, buttons);
    check(name + "_buttons_get_clicks", !missed.length, { missed });
  });
  for (const [n, { strip }] of found.entries())
    await byHand(`${name}_strip_${n + 1}_moves_window`, {}, () =>
      moveAndReturn(tools, strip),
    );
}

/** Changes a setting the way the Settings editor does: in the file, while the app runs. */
function setSetting(name, value) {
  profile.settings[name] = value; // Nothing is written for undefined, so that brings the default back.
  for (const file of profile.stores) {
    fs.writeFileSync(file + ".next", JSON.stringify(profile.settings, null, 2));
    fs.renameSync(file + ".next", file);
  }
}

const setLook = (on) => setSetting("workbench.skin", on);

async function findWindow(selector, known = []) {
  const page = await until(async () => {
    for (const w of app.windows())
      if (!known.includes(w) && (await w.locator(selector).isVisible()))
        return w;
  }, 90_000);
  page.setDefaultTimeout(15_000);
  return page;
}
async function sizeWindow(page, size = fullSize) {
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

/** Without options it opens the same profile again. */
async function launch(options) {
  stage = "PROFILE";
  if (options) profile = makeProfile(options);
  const { root, work, env } = profile;
  const { _electron } = createRequire(join(src, "package.json"))("playwright");
  stage = "LAUNCH";
  app = await _electron.launch({
    executablePath: join(
      src,
      ".build/electron/My Code.app/Contents/MacOS/My Code",
    ),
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
  await app.context().addInitScript(watchForLook);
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

/** One picture of the page, everything on it as text for the comparison, and the facts. */
async function shot(page, view, wait = true) {
  stage = "PICTURE_" + view.toUpperCase();
  await page.bringToFront();
  const still = wait ? await settle(page) : true;
  await quiet(page);
  const name = caseName + "-" + view;
  await page.screenshot({ path: join(out, name + ".png") });
  const found = await page.evaluate(facts);
  fs.writeFileSync(
    join(out, name + ".json"),
    JSON.stringify(
      { facts: found, elements: await page.evaluate(describe) },
      null,
      1,
    ),
  );
  await quiet(page);
  log("PICTURE", { case: caseName, view, still });
  return found;
}

/**
 * Asks shoot.mjs, outside the firewall group, for the next real picture or clip of this window. When only the recorder
 * had a fault, that clip is missing and the case goes on.
 */
async function realWindow(page, name, id, during) {
  stage = "WINDOW_" + captures.find((c) => c.name === name).kind.toUpperCase();
  await quiet(page);
  const file = (end) => join(asks, name + end);
  fs.writeFileSync(
    file(".part"),
    JSON.stringify({ id, pid: app.process().pid }),
    { flag: "wx", mode: 0o600 },
  );
  fs.renameSync(file(".part"), file(".want"));
  const done = () => !absent(file(".done"));
  if (during) {
    await until(() => done() || !absent(file(".recording")), 30_000);
    if (!done()) await during();
  }
  const { code, step, number, goesOn } = await until(
    () => JSON.parse(fs.readFileSync(file(".done"), "utf8")),
    75_000,
  );
  check("window_" + name, code === "OK", {
    result: code === "OK" ? code : fixed(code),
    ...(code !== "OK" && { step: fixed(step), number: Number.isSafeInteger(number) ? number : 0 }),
  });
  assert(code === "OK" || goesOn === true);
  await quiet(page);
}

/** The title's text must not touch a button, and a click must reach Sign In. Nothing is pressed. */
async function checkTitle(
  page,
  name,
  { needsSignIn = true, hidden, text = "tide-clock", cutOff = false } = {},
) {
  stage = "TITLE_BAR";
  // The title itself must show the expected text first. The log only says whether it did.
  await until(
    async () => (await page.evaluate(titleBar, text)).expected,
    10_000,
  ).catch(() => {});
  const bar = await page.evaluate(titleBar, text);
  check(
    name,
    bar.expected &&
      bar.words > 0 === !hidden &&
      (hidden || bar.cutOff === cutOff) &&
      bar.titleClear &&
      bar.buttonsClear &&
      (needsSignIn ? bar.signInReached : !bar.signIn.length || bar.signInReached),
    bar,
  );
}
/** The title bar at every width, from narrow to the Store's. Below 650 the look hides the title on purpose. */
async function titleAtAllWidths(page, name, long) {
  for (const width of [640, 1024, 1280, undefined]) {
    await sizeWindow(page, widths[width]);
    await settle(page);
    await checkTitle(page, `${name}_${width ?? size.width}`, {
      hidden: width === 640,
      ...(long && { text: long, cutOff: true }),
    });
    const picture = width ? `${name}-${width}` : name;
    if (titles.includes(picture)) await shot(page, picture);
  }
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

/** Shows the row with the agent picker. VS Code's menus ignore a click in their first 100 ms. */
async function showControls(page, pane) {
  const open = () =>
    pane.locator(".chat-viewpane-container.show-session-controls").count();
  const entry = page
    .locator(".monaco-menu .action-label:visible")
    .filter({ hasText: "Toggle Session Controls" })
    .first();
  await until(async () => {
    if (await open()) return true;
    try {
      await pane
        .locator(".composite.title .codicon-toolbar-more")
        .first()
        .click({ timeout: 3000 });
      await entry.waitFor({ timeout: 1500 });
      await delay(300);
      await entry.click({ timeout: 1500 });
      return await until(open, 2000);
    } catch {}
    await page.keyboard.press("Escape");
  }, 20_000);
}

/** Chooses who answers in the chat pane. The look hides that picker behind its menu. */
async function pickAgent(page, name) {
  stage = "AGENT";
  const pane = page.locator(".part.auxiliarybar");
  const picker = pane.locator(".chat-session-target-picker-item:visible").first();
  if (!(await until(() => picker.isVisible(), 5000).catch(() => false))) await showControls(page, pane);
  await picker.waitFor();
  const chosen = () =>
    picker.evaluate(
      (el, name) =>
        new RegExp(`\\b${name}\\b`, "i").test(
          [el.innerText, ...[el, ...el.querySelectorAll("[aria-label]")].map((n) => n.ariaLabel)].join(" "),
        ),
      name,
    );
  await until(async () => {
    if (await chosen()) return true;
    await picker.click({ timeout: 3000 });
    await page
      .locator(".action-widget .monaco-list-row:visible")
      .filter({ hasText: name === "Local" ? /^\s*Local\b/ : /\bCodex\b/ })
      .first()
      .click({ timeout: 2500 })
      .catch(() => page.keyboard.press("Escape"));
    await delay(800);
    return chosen();
  }, 60_000);
}

async function menu(page) {
  stage = "MENU";
  const word = page
    .locator(".part.editor .view-line")
    .filter({ hasText: "function heightAt" })
    .first();
  await word.click({ button: "right", position: { x: 90, y: 9 } });
  const items = page.locator(".monaco-menu .action-label:visible");
  await items.first().waitFor();
  await delay(700);
  const found = await shot(page, "menu", false);
  const inlineEdit = (await items.allInnerTexts()).some((text) =>
    /Edit Inline/.test(text),
  );
  await page.keyboard.press("Escape");
  await items.first().waitFor({ state: "hidden" });
  return { ...found, inlineEdit };
}
async function readme(page) {
  stage = "README";
  await page
    .locator(".explorer-folders-view .monaco-list-row")
    .filter({ hasText: "README.md" })
    .dblclick();
  await page
    .locator(".part.editor .view-line")
    .filter({ hasText: "A quiet clock" })
    .first()
    .waitFor();
  const found = await shot(page, "readme");
  await page.keyboard.press("Meta+w");
  await page
    .locator(".part.editor .view-line")
    .filter({ hasText: "readTide" })
    .first()
    .waitFor();
  return found;
}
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
/** The arrow beside Run opens VS Code's own task menu. Nothing in it is chosen. */
async function runMenuOpens(agents) {
  stage = "RUN_MENU";
  const row = agents.locator(".action-widget .monaco-list-row:visible").filter({ hasText: "Add Task" });
  const opened = await (async () => {
    await agents
      .locator(".part.titlebar .titlebar-right .action-item:has(.codicon-play) .dropdown-action-container .action-label")
      .click({ timeout: 5000 });
    await row.first().waitFor({ timeout: 5000 });
    return true;
  })().catch(() => false);
  check("agents_run_menu_opens", opened);
  await shot(agents, "run", false);
  await agents.keyboard.press("Escape");
  await row.first().waitFor({ state: "hidden", timeout: 5000 });
}
/** The panel's button is hidden here, so its command must be in the palette, with its shortcut. It isn't run. */
async function panelStillThere(agents) {
  stage = "PANEL_COMMAND";
  await agents.keyboard.press("Meta+Shift+p");
  const box = agents.locator(".quick-input-widget:visible");
  await box.locator("input:visible").first().fill(">Toggle Panel Visibility");
  const row = box.locator(".monaco-list-row:visible").filter({ hasText: "Toggle Panel Visibility" }).first();
  const command = await row.waitFor({ timeout: 8000 }).then(() => true, () => false);
  const keys = command ? await row.locator(".monaco-keybinding-key:visible").allInnerTexts() : [];
  check("agents_panel_command", command && keys.includes("J"), { command, shortcut: keys.includes("J") });
  await agents.keyboard.press("Escape");
  await box.waitFor({ state: "hidden", timeout: 5000 });
}
/** Fixed names and numbers about the code's font. A name that isn't on the list is only called "other". */
function codeFacts({ code, codeSize, codeLine, codeEditors, codeFirstShown }) {
  const known = ["Menlo", "Monaco", "Courier New", "monospace", "SF Mono", "Consolas"];
  const families = (code ?? "").split(",").map((name) => name.trim().replace(/^["']|["']$/g, "")).filter(Boolean);
  return {
    fonts: families.slice(0, 8).map((name) => (known.includes(name) ? name : "other")),
    count: families.length,
    size: parseFloat(codeSize) || 0,
    line: parseFloat(codeLine) || 0,
    editors: codeEditors,
    firstShown: codeFirstShown,
  };
}
async function closeWindow(page) {
  const closed = page.waitForEvent("close", { timeout: 10_000 }).catch(() => {});
  const window = await app.browserWindow(page);
  await window.evaluate((w) => w.close());
  await closed;
  await until(() => !app.windows().includes(page), 10_000);
  profile.agents = undefined;
}

/** The code file that is open must use the look's settings or VS Code's own, without opening it again. */
async function openFileIs(page, name, on) {
  stage = "OPEN_FILE";
  const expected = {
    editors: 1,
    font: on ? "look" : "standard",
    wraps: on,
    minimap: !on,
    minimapShown: !on,
    stickyScroll: !on,
  };
  const right = async () => JSON.stringify(await page.evaluate(openFile)) === JSON.stringify(expected);
  await until(right, 10_000).catch(() => {});
  const found = await page.evaluate(openFile);
  check(name, JSON.stringify(found) === JSON.stringify(expected), found);
}

function plainEditor(name, found, menuFound, readmeFound) {
  check(name + "_look_off", !found.look && found.leftovers === 0, {
    leftovers: found.leftovers,
  });
  check(name + "_no_edit_inline", !menuFound.inlineEdit);
  check(name + "_no_markdown_switch", !readmeFound.markdownSwitch);
  check(name + "_command_center_back", found.commandCenter);
}
function plainAgents(name, found) {
  check(name + "_agents_look_off", !found.look && found.leftovers === 0, {
    leftovers: found.leftovers,
  });
  check(
    name + "_agents_account_above",
    found.accountAbove && !found.accountBelow,
  );
  check(name + "_agents_no_search_button", !found.searchChats);
  check(name + "_agents_own_hint", found.pitchYourIdea && !found.planOrBuild);
}

async function reload(page) {
  stage = "RELOAD";
  await page.evaluate(() => {
    globalThis.__before = true;
  });
  await palette(page, "Developer: Reload Window");
  await until(
    () => page.evaluate(() => globalThis.__before === undefined),
    30_000,
  );
  await page.locator(editorRoot).waitFor({ timeout: 60_000 });
  await ready(page);
  return {
    seen: await page.evaluate(() => globalThis.__lookSeen === true),
    chat: (await page.evaluate(facts)).chat,
  };
}
/** Quits the app itself, as a person would, and opens the same profile again. */
async function reopen() {
  stage = "QUIT";
  await closeApp();
  const { page } = await launch();
  return page;
}
const chatIs = (page, open) =>
  until(async () => (await page.evaluate(facts)).chat > 0 === open, 5000).then(
    () => true,
    () => false,
  );
/** Checks whether the chat pane is there, and its width when it should be. */
async function chatPane(page, name, width) {
  const open = await chatIs(page, width !== 0);
  const { chat } = await page.evaluate(facts);
  check(name, open && Math.abs(chat - width) <= 2, { width: chat, expected: width });
}

const cases = {
  /** Store pictures and the clip, first of all. The settings of the reviewed filming package. */
  async store() {
    const { page, id } = await launch({ look: true, agents: false });
    await lookIs(page, true);
    await page.bringToFront();
    await shot(page, "editor");
    await checkTitle(page, "store_title", { needsSignIn: false });
    assert(!failed); // No Store picture of a title bar with a fault.
    await realWindow(page, "editor", id);
    for (const take of [1, 2])
      await realWindow(page, "look-" + take, id, async () => {
        // Off for a moment and back, so the clip starts and ends on the same picture.
        await delay(1500);
        setLook(false);
        await delay(2300);
        setLook(true);
      });
    await lookIs(page, true);
    await settle(page);
    await realWindow(page, "editor-after", id);
    const { agents, id: agentsId } = await openAgents(page, true);
    const other = await shot(agents, "agents");
    log("AGENTS_PLACE", { thisComputer: other.thisComputer });
    await realWindow(agents, "agents", agentsId);
  },

  /** Steps 1 and 3 to 7: the look as every new user gets it, then switched off and on. */
  async on() {
    const { page } = await launch({ look: true });
    await lookIs(page, true);
    const editor = await shot(page, "editor");
    check("sign_in_visible", editor.signIn);
    check("chat_status_shown", editor.chatStatus);
    const menuOn = await menu(page);
    check("edit_inline", menuOn.inlineEdit);
    const readmeOn = await readme(page);
    check("markdown_switch", readmeOn.markdownSwitch);
    const { agents } = await openAgents(page, true);
    // The project arrives in the new window a moment later, and Run with it.
    await until(async () => (await agents.evaluate(facts)).run !== "none", 15_000).catch(() => {});
    const agentsOn = await shot(agents, "agents");
    check("agents_run_beside_layout_buttons", agentsOn.run === "right", { run: agentsOn.run });
    check("agents_no_panel_button", !agentsOn.panelButton);
    check(
      "agents_account_below",
      agentsOn.accountBelow && !agentsOn.accountAbove,
    );
    check("agents_account_ready", !agentsOn.accountBusy);
    check("agents_search_button", agentsOn.searchChats);
    log("AGENTS_HINT", {
      planOrBuild: agentsOn.planOrBuild,
      thisComputer: agentsOn.thisComputer,
    });
    const top = await agents.evaluate(dragMarks, { from: 90, to: 260, height: 40 });
    const chatTop = await agents.evaluate(dragMarks, { from: 300, to: 1440, height: 40 });
    check("agents_strips_marked", top.strip && chatTop.strip, {
      sideBar: !!top.strip,
      chat: !!chatTop.strip,
    });
    check("agents_buttons_marked", top.buttons.length > 0 && top.clear, {
      buttons: top.buttons.length,
      disabled: top.disabled,
      covered: top.covered,
    });
    await runMenuOpens(agents);
    await panelStillThere(agents);

    await openFileIs(page, "open_file_on", true);
    stage = "SWITCH_OFF";
    await page.bringToFront();
    setLook(false);
    await Promise.all([lookIs(page, false), lookIs(agents, false)]);
    await delay(3000);
    caseName = "switched";
    const off = await shot(page, "editor");
    for (const name of ["codeBackground", "composer"])
      check(name + "_changed", off[name] && editor[name] && off[name] !== editor[name]);
    // Both fonts start with Menlo, so the log says which list it is, and everything else that could explain a surprise.
    const font = ({ code }) =>
      !code ? "none" : /^Menlo, monospace/.test(code) ? "look" : /^Menlo, Monaco/.test(code) ? "standard" : "other";
    check("code_changed", font(editor) === "look" && font(off) === "standard", {
      on: font(editor),
      off: font(off),
    });
    log("CODE_FACTS", { on: codeFacts(editor), off: codeFacts(off) });
    await openFileIs(page, "open_file_after_off", false);
    check("switched_chat_status", off.chatStatus);
    const menuOff = await menu(page);
    const readmeOff = await readme(page);
    plainEditor("switched", off, menuOff, readmeOff);
    check("path_row_lower", parseInt(readmeOff.pathRow) < parseInt(readmeOn.pathRow));
    const agentsOff = await shot(agents, "agents");
    plainAgents("switched", agentsOff);
    check("switched_agents_run_in_center", agentsOff.run === "center", { run: agentsOff.run });
    const plainTop = await agents.evaluate(dragMarks, { from: 90, to: 1440, height: 36 });
    check("switched_agents_marks", plainTop.strip && plainTop.clear, {
      buttons: plainTop.buttons.length,
    });
    await closeWindow(agents);

    // Widths that nobody chose go back to VS Code's own after a reload. A chosen width stays.
    const untouched = await reload(page);
    check("untouched_width", Math.abs(untouched.chat - 300) <= 2, {
      on: editor.chat,
      before: off.chat,
      after: untouched.chat,
    });
    check("reload_shows_no_look", !untouched.seen);
    await shot(page, "untouched");
    await openFileIs(page, "open_file_off", false);
    setLook(true);
    await lookIs(page, true);
    await openFileIs(page, "open_file_after_on", true);
    const again = await reload(page);
    check("watcher_sees_look", again.seen);
    stage = "DRAG_PANE";
    check("pane_there_after_switching", await chatIs(page, true), { width: again.chat });
    const box = await page
      .locator(".split-view-view:has(> .part.auxiliarybar)")
      .boundingBox();
    await page.mouse.move(box.x, 500);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 450, 500, { steps: 12 });
    await page.mouse.up();
    const chosen = await shot(page, "chosen-on");
    check("pane_dragged", Math.abs(chosen.chat - 450) <= 6, {
      width: chosen.chat,
    });
    setLook(false);
    await lookIs(page, false);
    const kept = await reload(page);
    check("chosen_width_kept", Math.abs(kept.chat - chosen.chat) <= 2, {
      width: kept.chat,
    });
    await shot(page, "chosen-off");
  },

  /** What a person left comes back after quitting: the chat pane open, closed, and open again. Then the look off. */
  async again() {
    let { page } = await launch({ look: true });
    await lookIs(page, true);
    const { chat: width } = await shot(page, "first");
    check("chat_open_at_first", width > 300, { width });
    for (const start of ["second", "third"]) {
      page = await reopen();
      await lookIs(page, true);
      await chatPane(page, "chat_open_at_" + start, width);
    }
    await shot(page, "third");
    const toggle = "View: Toggle Secondary Side Bar Visibility";
    await palette(page, toggle);
    await chatPane(page, "chat_closed", 0);
    for (const start of ["fourth", "fifth"]) {
      page = await reopen();
      await chatPane(page, "chat_closed_at_" + start, 0);
    }
    await shot(page, "closed");
    await palette(page, toggle);
    await chatPane(page, "chat_shown", width);
    page = await reopen();
    await chatPane(page, "chat_open_at_sixth", width);
    setLook(false);
    await lookIs(page, false);
    page = await reopen();
    await lookIs(page, false);
    const off = await shot(page, "off");
    check("off_look_gone", !off.look && off.leftovers === 0, {
      leftovers: off.leftovers,
    });
    check("off_command_center_back", off.commandCenter);
    check("off_chat_open", off.chat > 0, { width: off.chat });
    setLook(true);
    await lookIs(page, true);
    page = await reopen();
    await lookIs(page, true);
    await chatPane(page, "chat_open_after_off_and_on", off.chat);
  },

  /** The real mouse of this disposable Mac: every button at the top gets its click, and the strip moves the window. */
  async mouse() {
    const { page, id } = await launch({ look: true });
    await lookIs(page, true);
    await pressTop(page, id, "editor", [{ from: 90, to: 1440 }]);
    const { agents, id: agentsId } = await openAgents(page, true);
    await settle(agents);
    await pressTop(agents, agentsId, "agents", [
      { from: 90, to: 260 },
      { from: 300, to: 1440 },
    ]);
    // One of them for real: the search button at the top left opens its list.
    const searchButton =
      ".part.titlebar .left-toolbar-container .action-label.codicon-search";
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
    await agents.keyboard.press("Meta+b");
    const hidden = await until(
      async () => !(await agents.evaluate(facts)).sidebar,
      5000,
    ).then(() => true, () => false);
    check("agents_side_bar_hidden", hidden);
    assert(hidden);
    await pressTop(agents, agentsId, "agents_no_side_bar", [
      { from: 300, to: 1440 },
    ]);
  },

  /** The bar that asks whether to keep a change, whole at the normal and at a narrow width. */
  async review() {
    const { page } = await launch({ look: true, standIn: true });
    await lookIs(page, true);
    await pickAgent(page, "Local");
    stage = "ADD_ANSWER";
    await page.evaluate(addAnswer, {
      question: "Show the next low tide too",
      answer: "The clock now shows the next low tide below the high one.",
      changes: reviewChanges(profile.work),
    });
    for (const width of [undefined, 1024]) {
      stage = "REVIEW_BAR";
      await sizeWindow(page, widths[width]);
      await until(async () => (await page.evaluate(reviewBar)).keepAll, 15_000).catch(() => {});
      await shot(page, width ? "bar-" + width : "bar");
      const bar = await page.evaluate(reviewBar);
      const { bars, insideEditor, itemsInside, itemsApart, wordsWhole, reached, separators, ...rest } = bar;
      check(
        "review_bar_whole_" + (width ?? size.width),
        bars === 1 && [insideEditor, itemsInside, itemsApart, wordsWhole, reached, separators].every((ok) => ok === true),
        { bars, insideEditor, itemsInside, itemsApart, wordsWhole, reached, separators },
      );
      check(
        "review_bar_buttons_" + (width ?? size.width),
        rest.keep && rest.undo && rest.keepAll && !rest.undoAll && rest.fileArrows === 2 && rest.toggleDiff,
        rest,
      );
    }
    // VS Code's own buttons under an answer, the same with the look on and off.
    stage = "ANSWER_BUTTONS";
    await sizeWindow(page, widths[undefined]);
    const under = async () => {
      await page.locator(".part.auxiliarybar .interactive-response").last().hover();
      await until(async () => Object.values(await page.evaluate(answerButtons)).every(Boolean), 8000).catch(() => {});
      return page.evaluate(answerButtons);
    };
    const on = await under();
    check("answer_buttons", on.helpful && on.unhelpful && on.retry, on);
    await shot(page, "answer", false);
    setLook(false);
    await lookIs(page, false);
    const agentStillPresent = await page.evaluate(setAgentPresent);
    const off = await under();
    check("answer_buttons_as_without_look", JSON.stringify(on) === JSON.stringify(off), { ...off, agentStillPresent });
  },

  /** The title bar for someone who isn't signed in: a long title, the look off and on again, and after quitting. */
  async title() {
    const { page } = await launch({ look: true });
    await lookIs(page, true);
    await titleAtAllWidths(page, "first");

    // Longer than the title bar at every width. The look's own setting shows only the short project name.
    const long = "The moon moves the water in every harbor along the coast. ".repeat(4).trim();
    setSetting("window.title", long);
    await titleAtAllWidths(page, "long", long);
    setSetting("window.title", undefined);

    setLook(false);
    await lookIs(page, false);
    setLook(true);
    await lookIs(page, true);
    await titleAtAllWidths(page, "again");
    assert(await closeApp());
    const { page: reopened } = await launch();
    await lookIs(reopened, true);
    await titleAtAllWidths(reopened, "reopened");
  },

  /** Steps 8 and 9: a first start with the look off, and VS Code without the mod. */
  async off() {
    const { page } = await launch({ look: false });
    const editor = await shot(page, "editor");
    const menuFound = await menu(page);
    const readmeFound = await readme(page);
    plainEditor("first_start", editor, menuFound, readmeFound);
    const { agents } = await openAgents(page, false);
    plainAgents("first_start", await shot(agents, "agents"));
    await closeWindow(agents);
    check("first_start_shows_no_look", !(await reload(page)).seen);
  },
};
cases.plain = cases.off;
/** Step 2: VS Code's own chips for the open file and a selection. One case for each look and agent, all the same. */
const chipCases = [];
for (const agent of ["Codex", "Local"])
  for (const look of [true, false]) {
    const name = `chips-${look ? "on" : "off"}-${agent.toLowerCase()}`;
    chipCases.push(name);
    cases[name] = async () => {
      const { page } = await launch({ look, standIn: true });
      await lookIs(page, look);
      await pickAgent(page, agent);
      const seen = {};
      const note = async (part) => {
        stage = "CHIPS_" + part.toUpperCase();
        await shot(page, part);
        // Every case has its own throwaway folder, and a chip's label names it.
        const list = JSON.stringify(await page.evaluate(chips));
        seen[part] = JSON.parse(list.replaceAll(profile.root, ""));
      };
      const has = (test) =>
        until(async () => (await page.evaluate(chips)).some(test), 20_000).catch(() => {});
      await has((chip) => chip.text.includes("tide.ts"));
      await note("file");
      emptySeen[name] = await page.evaluate(emptyChat);
      await page
        .locator(".part.editor .view-line")
        .filter({ hasText: "function heightAt" })
        .first()
        .click({ position: { x: 90, y: 9 } });
      await page.keyboard.press("Home");
      await page.keyboard.press("Shift+End");
      await has((chip) => chip.byItself && /tide\.ts:\d/.test(chip.text));
      await note("selection");
      // Its own button, as a person would use it.
      await page.keyboard.press("Home");
      await has((chip) => chip.byItself && !/tide\.ts:\d/.test(chip.text));
      const button = page
        .locator(".part.auxiliarybar .chat-attached-context-attachment.implicit:visible .monaco-button")
        .first();
      if (await button.isVisible()) await button.click();
      await note("clicked");
      chipsSeen[name] = seen;
      log("CHIPS", {
        case: name,
        ...Object.fromEntries(
          Object.entries(seen).map(([part, list]) => [
            part,
            list.map(({ byItself, suggested, buttons }) => ({ byItself, suggested, buttons: buttons.length })),
          ]),
        ),
      });
      // Known from VS Code's own code: Codex shows a suggestion for the open file, and every chat shows a selection.
      if (agent === "Codex") check("open_file_shown", seen.file.length === 1 && seen.file[0].suggested);
      check("selection_shown", seen.selection.some((chip) => chip.byItself && !chip.suggested));
    };
  }
/** The look must not hide a chip that VS Code shows, or show another one. */
function compareChips() {
  caseName = "chips";
  for (const agent of ["codex", "local"]) {
    const [on, off] = ["on", "off"].map((look) => chipsSeen[`chips-${look}-${agent}`]);
    for (const part of ["file", "selection", "clicked"])
      check(
        `same_${part}_${agent}`,
        !!on?.[part] && JSON.stringify(on[part]) === JSON.stringify(off?.[part]),
        { on: on?.[part]?.length, off: off?.[part]?.length },
      );
    // The text of an empty chat must stay. A Local chat always has one.
    const [textOn, textOff] = ["on", "off"].map((look) => emptySeen[`chips-${look}-${agent}`]);
    check(
      `same_empty_chat_text_${agent}`,
      typeof textOn === "string" && textOn === textOff && (agent !== "local" || textOn.length > 0),
      { on: textOn?.length, off: textOff?.length },
    );
  }
}

/** True only when the app has ended and no process still names this case's throwaway folder. */
async function closeApp() {
  if (app) {
    const asked = Date.now();
    const child = app.process();
    const ended = () => child.exitCode !== null || child.signalCode !== null;
    await Promise.race([
      app.close().catch(() => {}),
      delay(10_000, undefined, { ref: false }),
    ]);
    if (!ended()) {
      if (stage === "QUIT") check("quits_by_itself", false, { ms: Date.now() - asked });
      child.kill("SIGKILL");
    }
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
      try {
        await cases[name]();
      } catch (error) {
        log("STOPPED", { case: caseName, stage });
        throw error;
      }
    },
    async close() {
      return !profile || closeApp();
    },
    clean() {
      if (profile)
        fs.rmSync(profile.root, { recursive: true, force: true, maxRetries: 3 });
      profile = undefined;
    },
  });
/** The class names in VS Code's own style sheets. */
function knownClasses() {
  const root = join(src, "src/vs");
  const names = new Set();
  for (const file of fs.readdirSync(root, { recursive: true }))
    if (file.endsWith(".css"))
      for (const [, name] of fs.readFileSync(join(root, file), "utf8").matchAll(/\.([a-z][a-z-]{1,60})(?![\w-])/g)) names.add(name);
  return names;
}
const compareAll = (a, b) =>
  compare(a, b, views, {
    log,
    known: knownClasses,
    read: (name) => ({
      elements: JSON.parse(fs.readFileSync(join(out, name + ".json"), "utf8"))
        .elements,
      picture: fs.readFileSync(join(out, name + ".png")),
    }),
  });

try {
  assert.equal(process.env.GITHUB_ACTIONS, "true");
  assert.equal(process.getegid(), 4321);
  assert(!process.env.GITHUB_TOKEN && !process.env.GH_TOKEN);
  if (phase === "unit") {
    verifyBuild(true);
    unitTests();
  } else if (phase === "plain") {
    removeMod();
    verifyBuild(false);
    if (!(await runAll(["plain"]))) failed = true;
    for (const name of ["off", "switched"])
      if (!compareAll(name, "plain")) failed = true;
  } else {
    assert(["store", "look", "mouse"].includes(phase));
    verifyBuild(true);
    const names =
      phase === "look" ? ["on", "again", "title", "review", ...chipCases, "off"] : [phase];
    if (!(await runAll(names))) failed = true;
    if (phase === "look") compareChips();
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
if (!(await programs.close())) {
  failed = true;
  log("HELPER_STILL_THERE", { phase });
}
process.exitCode = failed ? 1 : 0;
