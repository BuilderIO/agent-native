// Opens My Code signed out with a made-up project, follows the look check step by step and takes the pictures.
// Runs only inside the offline firewall group on a disposable GitHub Mac. Sends no message and signs in nowhere.
// The public log gets fixed names, numbers and yes or no. Everything written here stays on the runner: stage.mjs later
// picks the named pictures of a phase that passed.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { sandboxed, trustOnly } from "../tmp-chat-standin/trust.ts";
import { absent, captures, size, titles, views, widths } from "./media.mjs";
import {
  describe,
  drags,
  facts,
  notices,
  titleBar,
  watchForLook,
} from "./page.mjs";
import { makeProject } from "./project.mjs";
import { compare, lineOf, runCases } from "./runner.mjs";

const [phase, srcArg, outArg, patchArg, asks] = process.argv.slice(2);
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

const log = (code, fields = {}) => {
  console.log(JSON.stringify({ code, ...fields }));
};
const check = (name, ok, fields = {}) => {
  if (!ok) failed = true;
  log("CHECK", { case: caseName, name, ok: !!ok, ...fields });
};
async function until(test, ms = 20_000) {
  for (const end = Date.now() + ms; ; await delay(120)) {
    const value = await Promise.resolve(test()).catch(() => undefined);
    if (value) return value;
    assert(Date.now() < end, "timeout");
  }
}
const git = (args, env = {}) =>
  execFileSync("/usr/bin/git", args, {
    cwd: src,
    encoding: "utf8",
    maxBuffer: 1024 ** 3,
    stdio: ["ignore", "pipe", "ignore"],
    env: {
      PATH: "/usr/bin:/bin",
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_CONFIG_GLOBAL: "/dev/null",
      ...env,
    },
  }).trim();

/** The build must be VS Code's pinned source, with exactly the published patch or without it. */
function verifyBuild(patched) {
  stage = "BUILD_IDENTITY";
  assert.equal(git(["rev-parse", "HEAD"]), vscode.commit);
  assert.equal(
    createHash("sha256").update(fs.readFileSync(patch)).digest("hex"),
    mod.patchSha256,
  );
  const index = { GIT_INDEX_FILE: join(out, "verify-index-" + phase) };
  git(["read-tree", vscode.commit], index);
  if (patched) git(["apply", "--cached", patch], index);
  git(["diff", "--quiet", "--", ".", ":(exclude,top)product.json"], index);
  assert.equal(git(["ls-files", "-o", "--exclude-standard"], index), "");
  const product = JSON.parse(git(["show", vscode.commit + ":product.json"]));
  assert.deepEqual(
    JSON.parse(fs.readFileSync(join(src, "product.json"), "utf8")),
    { ...product, ...vscode.productIdentity },
  );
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

function removeMod() {
  stage = "REMOVE_MOD";
  git(["apply", "--reverse", patch]);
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

/** Changes the setting the way the Settings editor does: in the file, while the app runs. */
function setLook(on) {
  profile.settings["workbench.skin"] = on;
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

/** Asks shoot.mjs, outside the firewall group, for the next real picture or clip of this window. */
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
  const { code } = await until(
    () => JSON.parse(fs.readFileSync(file(".done"), "utf8")),
    75_000,
  );
  log("WINDOW", { name, result: code });
  assert.equal(code, "OK");
  await quiet(page);
}

/** The title's text must not touch a button, and a click must reach Sign In. Nothing is pressed. */
async function checkTitle(page, name, { needsSignIn = true, hidden } = {}) {
  stage = "TITLE_BAR";
  const bar = await page.evaluate(titleBar);
  check(
    name,
    bar.words > 0 === !hidden &&
      bar.titleClear &&
      bar.buttonsClear &&
      (needsSignIn ? bar.signInReached : !bar.signIn.length || bar.signInReached),
    bar,
  );
}
/** The title bar at every width, from narrow to the Store's. Below 650 the look hides the title on purpose. */
async function titleAtAllWidths(page, name) {
  for (const width of [640, 1024, 1280, undefined]) {
    await sizeWindow(page, widths[width]);
    await settle(page);
    await checkTitle(page, `${name}_${width ?? size.width}`, {
      hidden: width === 640,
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
async function closeWindow(page) {
  const closed = page.waitForEvent("close", { timeout: 10_000 }).catch(() => {});
  const window = await app.browserWindow(page);
  await window.evaluate((w) => w.close());
  await closed;
  await until(() => !app.windows().includes(page), 10_000);
  profile.agents = undefined;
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
  return page.evaluate(() => ({
    seen: globalThis.__lookSeen === true,
    chat: Math.round(
      document.querySelector(".part.auxiliarybar").getBoundingClientRect()
        .width,
    ),
  }));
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
    const menuOn = await menu(page);
    check("edit_inline", menuOn.inlineEdit);
    const readmeOn = await readme(page);
    check("markdown_switch", readmeOn.markdownSwitch);
    const { agents } = await openAgents(page, true);
    const agentsOn = await shot(agents, "agents");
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
    check("agents_strip_drags", await agents.evaluate(drags, { x: 190, y: 12 }));

    stage = "SWITCH_OFF";
    await page.bringToFront();
    setLook(false);
    await Promise.all([lookIs(page, false), lookIs(agents, false)]);
    await delay(3000);
    caseName = "switched";
    const off = await shot(page, "editor");
    check(
      "fonts_and_colors_changed",
      off.code !== editor.code &&
        off.codeBackground !== editor.codeBackground &&
        off.composerFont !== editor.composerFont,
    );
    const menuOff = await menu(page);
    const readmeOff = await readme(page);
    plainEditor("switched", off, menuOff, readmeOff);
    check("path_row_lower", parseInt(readmeOff.pathRow) < parseInt(readmeOn.pathRow));
    plainAgents("switched", await shot(agents, "agents"));
    check(
      "switched_agents_bar_drags",
      await agents.evaluate(drags, { x: 420, y: 8 }),
    );
    await closeWindow(agents);

    // Widths that nobody chose go back to VS Code's own after a reload. A chosen width stays.
    const untouched = await reload(page);
    check("untouched_width", Math.abs(untouched.chat - 300) <= 2, {
      before: off.chat,
      after: untouched.chat,
    });
    check("reload_shows_no_look", !untouched.seen);
    await shot(page, "untouched");
    setLook(true);
    await lookIs(page, true);
    const again = await reload(page);
    check("watcher_sees_look", again.seen);
    stage = "DRAG_PANE";
    const box = await page.locator(".part.auxiliarybar").boundingBox();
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

  /** Step 2: the quiet chip for the open file, with the offline stand-in agent of the chat test. */
  async chip() {
    const { page } = await launch({ look: true, standIn: true });
    await lookIs(page, true);
    const pane = page.locator(".part.auxiliarybar");
    stage = "AGENT";
    const picker = pane.locator(".chat-session-target-picker-item:visible").first();
    if (!(await picker.isVisible())) await showControls(page, pane);
    await picker.waitFor();
    const chosen = () =>
      picker.evaluate((el) =>
        /\bcodex\b/i.test(el.innerText + el.ariaLabel + el.innerHTML),
      );
    await until(async () => {
      if (await chosen()) return true;
      await picker.click({ timeout: 3000 });
      await page
        .locator(".action-widget .monaco-list-row:visible")
        .filter({ hasText: /\bCodex\b/ })
        .first()
        .click({ timeout: 2500 })
        .catch(() => page.keyboard.press("Escape"));
      await delay(800);
      return chosen();
    }, 60_000);
    stage = "CHIP";
    const chip = pane
      .locator(".chat-attached-context-attachment.implicit:visible")
      .filter({ hasText: "tide.ts" })
      .first();
    await chip.waitFor({ timeout: 45_000 });
    const state = () =>
      chip.evaluate((el) => ({
        quiet: !el.classList.contains("disabled"),
        edge: getComputedStyle(el).borderTopStyle,
      }));
    const included = await state();
    check("chip_included", included.quiet && included.edge === "solid");
    await shot(page, "included");
    await chip.click();
    await until(async () => !(await state()).quiet, 5000);
    check("chip_excluded", (await state()).edge === "dashed");
    await shot(page, "excluded");
    await chip.click();
    await until(async () => (await state()).quiet, 5000);
    check("chip_back", (await state()).edge === "solid");
  },

  /** The title bar for someone who isn't signed in: a long name, the look off and on again, and after quitting. */
  async title() {
    const { page } = await launch({ look: true });
    await lookIs(page, true);
    await titleAtAllWidths(page, "first");

    stage = "LONG_NAME";
    const long = "how-the-moon-moves-the-water-in-every-harbor-along-the-coast";
    fs.writeFileSync(
      join(profile.work, "src", long + ".ts"),
      "export const pull = 1;\n",
      { flag: "wx" },
    );
    const opened = page
      .locator(".part.editor .view-line")
      .filter({ hasText: "pull" })
      .first();
    await until(async () => {
      await page.keyboard.press("Meta+p");
      await page
        .locator(".quick-input-widget input:visible")
        .first()
        .fill(long);
      await delay(800);
      await page.keyboard.press("Enter");
      await opened.waitFor({ timeout: 2000 }).catch(() => {});
      if (await opened.isVisible()) return true;
      await page.keyboard.press("Escape");
    }, 30_000);
    await titleAtAllWidths(page, "long");
    await page.keyboard.press("Meta+w");
    await opened.waitFor({ state: "hidden" });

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
const compareAll = (a, b) =>
  compare(a, b, views, {
    log,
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
  if (phase === "plain") {
    removeMod();
    verifyBuild(false);
    if (!(await runAll(["plain"]))) failed = true;
    for (const name of ["off", "switched"])
      if (!compareAll(name, "plain")) failed = true;
  } else {
    assert(phase === "store" || phase === "look");
    verifyBuild(true);
    const names = phase === "store" ? ["store"] : ["on", "title", "chip", "off"];
    if (!(await runAll(names))) failed = true;
  }
  if (!failed) {
    fs.writeFileSync(join(out, phase + ".ok"), phase, { flag: "wx" });
    log("PHASE_OK", { phase });
  }
} catch (error) {
  failed = true;
  log("FAILED", { phase, stage, line: lineOf(error) });
}
process.exitCode = failed ? 1 : 0;
