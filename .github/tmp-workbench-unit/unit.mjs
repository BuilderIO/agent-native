// VS Code's own unit tests and type check with the mod, on a Mac of their own. No window of the app and no picture.
//   tests   every test file that the mod touches, in one window, then the new tests on the old rule and on the new one
//   types   VS Code's own type check
//   plain   only to read more about a failed test: its file alone, then the same files on VS Code without the mod
// Runs only on a disposable GitHub Mac, inside the firewall group of offline.mjs. Everything is logged as fixed codes,
// numbers and names that stand in the source. Nothing that a command writes is passed on.
//
// The exit code says how a phase ended. Only a phase that ran to its end gets 0, 40 or 41. A wrong source, a time limit, a
// signal, a report that isn't complete and everything else that isn't an ordinary result stops the phase at once with 1.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { dirname, join, resolve } from "node:path";

import { IdentityError, plainGit, verifySource } from "../tmp-workbench-theme/identity.mjs";
import { read } from "../tmp-workbench-theme/report.mjs";
import { onlyThese } from "../tmp-workbench-theme/verdict.mjs";
import { ending, locate, outcome, typeErrors, values } from "./cases.mjs";

const minute = 60_000;
// The wrapper stops a phase after 21 minutes. Every limit in here ends before that, so that a slow command is stopped and
// named by this file, and there is time to clean up.
const deadline = Date.now() + 19.5 * minute;

const [phase, srcArg, outArg, patchArg] = process.argv.slice(2);
const src = fs.realpathSync(srcArg);
const out = fs.realpathSync(outArg);
const patch = resolve(patchArg);
const { mod, vscode } = JSON.parse(fs.readFileSync(join(import.meta.dirname, "../tmp-chat-local-model/config.json"), "utf8"));
const versions = { new: { patch, sha: mod.patchSha256 }, none: { sha: "none" } };
const program = join(src, ".build/electron/My Code.app/Contents/MacOS/My Code");

const GREEN = 0, STOPPED = 1, FAILED_TESTS = 40, RED = 41;

let stage = "START";
let failed = false;
let failedTests = false;
let version = "new";
const log = (code, fields = {}) => console.log(JSON.stringify({ code, phase, ...fields, patch: versions[version].sha.slice(0, 12) }));
const check = (name, ok, fields = {}) => {
  if (!ok) failed = true;
  log("CHECK", { name, ok: !!ok, ...fields });
};

/** Runs one command with a limit and logs how long it took and why it ended. */
function run(name, limit, file, args, options = {}) {
  const start = Date.now();
  const timeout = Math.min(limit, deadline - start);
  const result = timeout < 10_000 ? { error: {} } : spawnSync(file, args, { cwd: src, encoding: "utf8", killSignal: "SIGKILL", maxBuffer: 512 * 1024 ** 2, ...options, timeout });
  const end = ending(result);
  log("COMMAND", { name, limit: Math.round(Math.max(0, timeout) / 1000), seconds: Math.round((Date.now() - start) / 1000), ...end });
  return { ...end, stdout: result.stdout ?? "" };
}
const done = (result) => result.end === "EXIT" && result.status === 0;

/** Only VS Code's changed files are compiled again. */
const rebuild = () => assert(done(run("rebuild", 5 * minute, process.execPath, ["build/next/build-fast.ts", "--client-only"], { stdio: "ignore" })));
/** The source must be VS Code's pinned one with exactly this patch, or without any. */
function verifyBuild() {
  stage = "BUILD_IDENTITY";
  const { patch, sha } = versions[version];
  verifySource({ src, commit: vscode.commit, patch, sha, index: join(out, "verify-index"), product: vscode.productIdentity });
  for (const file of ["workbench/workbench.common.main.js", "sessions/sessions.common.main.js"])
    assert.equal(fs.readFileSync(join(src, "out/vs", file), "utf8").includes("/contrib/skin/"), !!patch);
  log("BUILD_IS", { version, sha256: sha });
}
function takePatchOut() {
  stage = "TAKE_PATCH_OUT";
  assert(done(run("take-patch-out", minute, "/usr/bin/git", ["apply", "--reverse", patch], { stdio: "ignore", env: { PATH: "/usr/bin:/bin", ...plainGit } })));
  version = "none";
  rebuild();
}

const home = fs.realpathSync(fs.mkdtempSync("/tmp/cs-"));
const env = {
  HOME: home,
  CFFIXED_USER_HOME: home,
  TMPDIR: home,
  PATH: dirname(process.execPath) + ":/usr/bin:/bin:/usr/sbin:/sbin",
  LANG: "en_US.UTF-8",
};
/** Runs test files together in one hidden window of VS Code's own test runner. */
function tests(name, limit, files) {
  const args = ["test/unit/electron/index.js", "--use-mock-keychain", "--password-store=basic", "--reporter", "full-json-stream"];
  const result = run(name, limit, program, [...args, ...files.flatMap((file) => ["--run", file])], { env, stdio: ["ignore", "pipe", "pipe"] });
  const { stdout, ...ended } = result;
  try {
    return { ...ended, report: "COMPLETE", ...read(stdout) };
  } catch (error) {
    return { ...ended, report: /^[A-Z_]{3,30}$/.test(error.message) ? error.message : "UNKNOWN", passed: [], failed: [] };
  }
}
const counts = ({ end, status, signal, report, passed, failed }) => ({ end, status, signal, report, passing: passed.length, failing: failed.length });
/** Stops the phase unless the runner finished its report by itself and ended with 1 exactly when a test failed. */
const complete = ({ end, status, report, failed }) => assert(end === "EXIT" && report === "COMPLETE" && status === (failed.length ? 1 : 0));
const good = (result, least) => done(result) && result.report === "COMPLETE" && result.passed.length >= least && !result.failed.length;
/** Names the failing tests of a run, with places that were checked against the source. At most 20, and says how many there are. */
function name(where, result, files) {
  const sources = Object.fromEntries(files.map((file) => [file, fs.readFileSync(join(src, file), "utf8")]));
  const places = result.failed.slice(0, 20).map((test) => ({ test, place: locate(test, sources) }));
  for (const { test, place } of places) {
    log("FAILED_TEST", { where, ...place, seconds: Math.round((test.duration ?? 0) / 100) / 10 });
    const compared = place.known && values(test, sources[place.file]);
    if (compared) log("COMPARED", { where, file: place.file, case: place.case, ...compared });
  }
  if (result.failed.length > places.length) log("MORE_FAILED_TESTS", { where, count: result.failed.length - places.length });
  return places;
}

const text = fs.readFileSync(patch, "utf8");
/** Every test file that the mod changes or adds. */
const inPatch = [...text.matchAll(/^\+\+\+ b\/(src\/\S+\.test\.ts)$/gm)].map((m) => m[1]);
/** Those that VS Code doesn't have without the mod. */
const onlyInPatch = [...text.matchAll(/^--- \/dev\/null\n\+\+\+ b\/(src\/\S+\.test\.ts)$/gm)].map((m) => m[1]);
// Two more that cover code it changes, and one whose menus must stay as they are when it shares a window with the new tests.
const files = [
  ...new Set([
    ...inPatch,
    "src/vs/workbench/test/browser/parts/auxiliaryBarPart.test.ts",
    "src/vs/sessions/test/browser/titlebarPart.test.ts",
    "src/vs/sessions/contrib/sessions/test/browser/sessionsActions.test.ts",
  ]),
];
const record = join(out, "failed-tests.json");
const together = 8 * minute;
const few = 3 * minute;

const phases = {
  tests() {
    stage = "UNIT_TESTS";
    for (const file of files) assert(fs.existsSync(join(src, file)));
    const all = tests("unit-tests", together, files);
    check("unit_tests", good(all, 4000), { files: files.length, ...counts(all) });
    complete(all);
    const failing = name("together", all, files);
    const inAll = (title) => all.passed.some((test) => (test.title ?? "") === title);
    const theme = [
      "shows in dark themes only",
      "goes by the chosen theme until the theme is loaded",
      ...["by default", "with an explicit choice"].map(
        (how) => `leaves an open window in light and high contrast themes and comes back in a dark one, ${how}`,
      ),
    ];
    const agents = "keeps only Automations and workspaces in themes without the look, and comes back in a dark one";
    const permissions = [
      "Agent Workbench hides the row below the input only while the permissions are known to be the default",
      "marks only the built-in default level as the default",
    ];
    check("new_unit_tests_ran", [...theme, agents, ...permissions].every(inAll));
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
      without = tests("old-rule", few, two);
    } finally {
      fs.writeFileSync(file, own);
      rebuild();
    }
    assert(built());
    check("new_tests_fail_with_old_rule", without.report === "COMPLETE" && onlyThese(without.failed, theme), counts(without));
    complete(without);
    const again = tests("new-rule", few, two);
    check("new_tests_pass_with_new_rule", good(again, theme.length) && theme.every((title) => again.passed.some((test) => test.title === title)), counts(again));
    complete(again);
    verifyBuild();
    if (!failing.length) return;
    // Full titles stay on this Mac. The part with plain VS Code finds the same tests by them.
    fs.writeFileSync(record, JSON.stringify(failing.map(({ test, place }) => ({ fullTitle: test.fullTitle, place }))), { flag: "wx" });
    failedTests = true;
  },

  types() {
    stage = "TYPES";
    const types = run("types", 19 * minute, join(src, "node_modules/.bin/tsc"), ["--project", "./src/tsconfig.json", "--noEmit", "--skipLibCheck"], { env, stdio: ["ignore", "pipe", "ignore"] });
    const errors = typeErrors(types.stdout, (file) => fs.existsSync(join(src, file)));
    check("types", done(types) && !errors.length, { errors: errors.length, first: errors.slice(0, 10) });
    // TypeScript ends with 1 or 2 when it found errors. Without an error to show, that isn't a result.
    assert(types.end === "EXIT" && (errors.length ? [1, 2].includes(types.status) : types.status === 0));
    verifyBuild();
  },

  // Its result is there to be read. It never changes the result of the other parts, and the last step doesn't look at it.
  plain() {
    const failing = JSON.parse(fs.readFileSync(record, "utf8"));
    assert(failing.length > 0);
    stage = "ALONE";
    runAlone(failing);
    takePatchOut();
    verifyBuild();
    stage = "PLAIN_TESTS";
    for (const file of onlyInPatch) assert(!fs.existsSync(join(src, file)));
    log("LEFT_OUT", { files: onlyInPatch });
    const stock = files.filter((file) => !onlyInPatch.includes(file));
    const all = tests("plain-together", together, stock);
    log("PLAIN", { files: stock.length, ...counts(all) });
    complete(all);
    name("plain-together", all, stock);
    for (const { fullTitle, place } of failing) log("SAME_TEST", { file: place.file, case: place.case, where: "plain-together", result: outcome(all, fullTitle) });
    runAlone(failing.filter(({ place }) => !onlyInPatch.includes(place.file)));
    verifyBuild();
  },
};
/** Each file with a failing test by itself, three at most. */
function runAlone(failing) {
  const where = version === "none" ? "plain-alone" : "alone";
  const known = [...new Set(failing.map(({ place }) => place.file).filter(Boolean))];
  for (const file of known.slice(0, 3)) {
    const result = tests(where, few / 2, [file]);
    log("ALONE", { where, file, ...counts(result) });
    complete(result);
    name(where, result, [file]);
    for (const { fullTitle, place } of failing) if (place.file === file) log("SAME_TEST", { file, case: place.case, where, result: outcome(result, fullTitle) });
  }
  const unplaced = failing.filter(({ place }) => !place.file).length;
  if (unplaced || known.length > 3) log("NOT_RUN_ALONE", { unplaced, files: Math.max(0, known.length - 3) });
}

let code = STOPPED;
try {
  assert.equal(process.env.GITHUB_ACTIONS, "true");
  assert.equal(process.getegid(), 4321);
  assert(!process.env.GITHUB_TOKEN && !process.env.GH_TOKEN);
  assert(Object.hasOwn(phases, phase));
  verifyBuild();
  phases[phase]();
  // Only a part with every check green gets its mark, and the last step wants the marks of "tests" and "types".
  if (!failed && phase !== "plain") {
    fs.writeFileSync(join(out, phase + ".ok"), phase, { flag: "wx" });
    log("PHASE_OK");
  }
  code = failedTests ? FAILED_TESTS : failed ? RED : GREEN;
} catch (error) {
  if (error instanceof IdentityError) log("IDENTITY", { result: error.code, ...error.fields });
  log("FAILED", { stage, line: Number(/unit\.mjs:(\d+)/.exec(error?.stack ?? "")?.[1] ?? 0) });
} finally {
  fs.rmSync(home, { recursive: true, force: true, maxRetries: 3 });
}
log("PHASE_ENDED", { exit: code });
process.exitCode = code;
