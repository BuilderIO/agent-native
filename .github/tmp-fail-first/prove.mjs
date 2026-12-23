// Runs only inside the offline firewall group on a disposable GitHub Mac.
//   types: VS Code's own type check of the pinned source with the patch
//   tests: the tests of the repair on the repaired code, then on the code before it. The Run button's and the title bar's only on the repaired code
// The public log gets fixed codes, numbers and short hashes. Everything else stays on the runner.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { dirname, join, resolve } from "node:path";

import { cases, files, runButton, titleBarRow } from "./cases.mjs";
import { IdentityError, plainGit, verifySource } from "./identity.mjs";
import { judge, judgeOnly, read } from "./judge.mjs";

const [phase, srcArg, patchArg, tools] = process.argv.slice(2);
const src = fs.realpathSync(srcArg);
const patch = resolve(patchArg);
const beforePatch = join(import.meta.dirname, "before.patch");
const { patchSha256, beforeSha256, beforeBlobs, vscode } = JSON.parse(
  fs.readFileSync(join(import.meta.dirname, "config.json"), "utf8"),
);
let stage = "START";
const log = (code, fields = {}) =>
  console.log(JSON.stringify({ code, ...fields }));

const root = fs.realpathSync(fs.mkdtempSync("/tmp/ff-"));
/** A new home for each program, so that nothing carries over from one run to the next. */
function env() {
  const home = fs.mkdtempSync(join(root, "h-"));
  return {
    HOME: home,
    CFFIXED_USER_HOME: home,
    TMPDIR: home,
    PATH: [
      join(tools, "node_modules/.bin"),
      dirname(process.execPath),
      "/usr/bin:/bin:/usr/sbin:/sbin",
    ].join(":"),
    LANG: "en_US.UTF-8",
    ...plainGit,
  };
}
const run = (file, args, minutes) =>
  spawnSync(file, args, {
    cwd: src,
    env: env(),
    encoding: "utf8",
    timeout: minutes * 60_000,
    killSignal: "SIGKILL",
    maxBuffer: 512 * 1024 ** 2,
    stdio: ["ignore", "pipe", "pipe"],
  });
const git = (args, index) =>
  execFileSync("/usr/bin/git", args, {
    cwd: src,
    encoding: "utf8",
    maxBuffer: 1024 ** 3,
    stdio: ["ignore", "pipe", "ignore"],
    env: {
      PATH: "/usr/bin:/bin",
      ...plainGit,
      ...(index && { GIT_INDEX_FILE: index }),
    },
  }).trim();

function verifyRepaired() {
  stage = "IDENTITY";
  verifySource({
    src,
    commit: vscode.commit,
    patch,
    sha: patchSha256,
    index: join(root, "index"),
    product: vscode.productIdentity,
  });
}
/** The source is the repaired one, with exactly the listed files as they were before the repair. */
function verifyBefore() {
  stage = "IDENTITY_BEFORE";
  const index = join(root, "index-before");
  git(["read-tree", vscode.commit], index);
  git(["apply", "--cached", patch], index);
  git(["apply", "--cached", beforePatch], index);
  // Fails when any file differs.
  git(["diff", "--quiet", "--", ".", ":(exclude,top)product.json"], index);
  assert.equal(git(["ls-files", "-o", "--exclude-standard"], index), "");
  for (const [file, blob] of Object.entries(beforeBlobs))
    assert.equal(git(["hash-object", "--no-filters", file]), blob);
}
/** Whether the compiled client is the repaired one. This word is only in the repaired code. */
function verifyCompiled(repaired) {
  stage = repaired ? "COMPILED" : "COMPILED_BEFORE";
  for (const file of [
    "vs/workbench/contrib/chat/browser/widget/chatWidget.js",
    "vs/workbench/contrib/chat/browser/actions/chatExecuteActions.js",
  ])
    assert.equal(
      fs.readFileSync(join(src, "out", file), "utf8").includes("startSending"),
      repaired,
    );
}

function types() {
  verifyRepaired();
  stage = "TYPES";
  const start = Date.now();
  const result = run(
    join(src, "node_modules/.bin/tsc"),
    ["--project", "./src/tsconfig.json", "--noEmit", "--skipLibCheck"],
    15,
  );
  const errors = [
    ...result.stdout.matchAll(/^(\S+?)\((\d+),\d+\): error TS(\d+)/gm),
  ];
  // Where an error is, as its place in the patch's own public list of files, or -1 for a file that the patch doesn't touch.
  const changed = [
    ...fs.readFileSync(patch, "utf8").matchAll(/^diff --git a\/(\S+) /gm),
  ].map((m) => m[1]);
  log("TYPES", {
    status: result.status,
    errors: errors.length,
    first: errors.slice(0, 20).map(([, file, line, code]) => ({
      file: changed.indexOf(file.replace(/^\.\//, "")),
      line: Number(line),
      code: Number(code),
    })),
    seconds: Math.round((Date.now() - start) / 1000),
  });
  assert.equal(result.status, 0);
  assert.equal(errors.length, 0);
}

function unit(name, list, minutes, only) {
  stage = "UNIT_" + name;
  const start = Date.now();
  const result = run(
    join(src, ".build/electron/My Code.app/Contents/MacOS/My Code"),
    [
      "test/unit/electron/index.js",
      "--use-mock-keychain",
      "--password-store=basic",
      "--reporter",
      "full-json-stream",
      ...list.flatMap((file) => ["--run", "src/" + file]),
      ...(only ? ["--grep", only] : []),
    ],
    minutes,
  );
  stage = "REPORT_" + name;
  const report = read(result.stdout);
  log("UNIT", {
    name,
    status: result.status,
    passed: report.passed.length,
    failed: report.failed.length,
    seconds: Math.round((Date.now() - start) / 1000),
  });
  // Zero only without failures, or the report and the program disagree.
  assert.equal(result.status === 0, report.failed.length === 0);
  return report;
}

function tests() {
  verifyRepaired();
  verifyCompiled(true);
  const after = unit("AFTER", files, 7);
  const button = unit("RUN_BUTTON", runButton.files, 2);
  const row = unit("TITLE_BAR", titleBarRow.files, 2, titleBarRow.only);

  stage = "SWITCH";
  const digest = createHash("sha256").update(fs.readFileSync(beforePatch));
  assert.equal(digest.digest("hex"), beforeSha256);
  git(["apply", beforePatch]);
  verifyBefore();
  stage = "COMPILE_BEFORE";
  const compiled = run(
    process.execPath,
    ["build/next/build-fast.ts", "--client-only"],
    5,
  );
  assert.equal(compiled.status, 0);
  verifyBefore();
  verifyCompiled(false);
  const before = unit("BEFORE", files, 7);

  stage = "JUDGE";
  const verdict = judge(cases, after, before);
  for (const result of verdict.results) log("CASE", result);
  log("OTHER_FAILURES", verdict.others);
  log("PROOF", { cases: cases.length, ok: verdict.ok });
  const newOnly = [
    ["RUN_BUTTON", runButton, button],
    ["TITLE_BAR", titleBarRow, row],
  ].map(([name, { cases: list }, report]) => {
    const run = judgeOnly(list, report);
    for (const result of run.results) log("CASE", result);
    log(name, { cases: list.length, failed: run.failed, ok: run.ok });
    return run.ok;
  });
  stage = "PROOF";
  assert(verdict.ok);
  assert.deepEqual(newOnly, [true, true]);
}

try {
  assert.equal(process.env.GITHUB_ACTIONS, "true");
  assert.equal(process.getgid(), 4321); // The group that the firewall holds.
  assert(phase === "types" || phase === "tests");
  if (phase === "types") types();
  else tests();
  log("DONE", { phase });
} catch (error) {
  if (error instanceof IdentityError)
    log("IDENTITY", { result: error.code, ...error.fields });
  const known = /^[A-Z_]{4,30}$/.test(error?.message) ? error.message : undefined;
  const line = /prove\.mjs:(\d+)/.exec(error?.stack ?? "")?.[1];
  log("FAIL", { phase, stage, reason: known, line: Number(line ?? 0) });
  process.exitCode = 1;
} finally {
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 });
}
