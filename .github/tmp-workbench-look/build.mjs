// Builds My Code from VS Code's pinned source with the mod, using VS Code's own three build steps and nothing else.
// A refused download ends it. Build output stays on the runner.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, statfsSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { guarded } from "./guarded.mjs";
import { rawHostBlocked } from "./raw-host.mjs";

const [src, patchFile] = process.argv.slice(2).map((path) => resolve(path));
const { mod, vscode } = JSON.parse(
  readFileSync(
    join(import.meta.dirname, "../tmp-chat-local-model/config.json"),
    "utf8",
  ),
);
const tools = join(process.env.RUNNER_TEMP, "tools");
const buildLog = join(process.env.RUNNER_TEMP, "build.log");
const env = { ...process.env, LOG: buildLog };
delete env.GITHUB_TOKEN;
const token = process.env.GITHUB_TOKEN;
delete process.env.GITHUB_TOKEN;
const git = (...args) =>
  execFileSync("git", args, {
    cwd: src,
    env,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();

let current = "START";
async function step(name, program, ...args) {
  current = name;
  const start = Date.now();
  const result = await guarded(
    "/bin/sh",
    ["-c", 'exec "$@" >>"$LOG" 2>&1', "sh", program, ...args],
    { cwd: src, buildLog, onError() {} },
  );
  if (result.refused) current = "DOWNLOAD_REFUSED";
  assert(!result.refused);
  assert.equal(result.status, 0);
  console.log(
    JSON.stringify({
      step: name,
      seconds: Math.round((Date.now() - start) / 1000),
    }),
  );
}

try {
  assert.equal(process.env.GITHUB_ACTIONS, "true");
  assert.equal(process.versions.node, vscode.nodeVersion);
  await rawHostBlocked();
  const disk = statfsSync(process.env.RUNNER_TEMP);
  assert((disk.bavail * disk.bsize) / 1024 ** 3 >= 14);
  const patch = readFileSync(patchFile);
  assert.equal(
    createHash("sha256").update(patch).digest("hex"),
    mod.patchSha256,
  );
  mkdirSync(src);
  process.env.LOG = buildLog;

  await step("INIT", "git", "init", "-q");
  await step(
    "FETCH",
    "git",
    "fetch",
    "-q",
    "--depth",
    "1",
    vscode.repository,
    vscode.commit,
  );
  await step("CHECKOUT", "git", "checkout", "-q", "--detach", "FETCH_HEAD");
  assert.equal(git("rev-parse", "HEAD"), vscode.commit);
  await step("APPLY", "git", "apply", patchFile);
  const file = join(src, "product.json");
  writeFileSync(
    file,
    JSON.stringify(
      { ...JSON.parse(readFileSync(file, "utf8")), ...vscode.productIdentity },
      null,
      "\t",
    ) + "\n",
  );
  await step(
    "PNPM",
    "npm",
    "install",
    "--prefix",
    tools,
    "--no-audit",
    "--no-fund",
    "pnpm@" + vscode.pnpmVersion,
  );
  process.env.PATH = join(tools, "node_modules/.bin") + ":" + process.env.PATH;
  const before = git("status", "--porcelain=v1", "--untracked-files=all");
  process.env.GITHUB_TOKEN = token; // Only for the two steps that download from GitHub.
  await step("DEPENDENCIES", "pnpm", "install", "--frozen-lockfile");
  await step("ELECTRON", "pnpm", "run", "electron");
  delete process.env.GITHUB_TOKEN;
  await step("COMPILE", "pnpm", "run", "build-fast");
  current = "VERIFY";
  assert.equal(
    git("status", "--porcelain=v1", "--untracked-files=all"),
    before,
  );
  await rawHostBlocked();
  console.log(JSON.stringify({ code: "BUILT" }));
} catch (error) {
  const line = /build\.mjs:(\d+)/.exec(error?.stack ?? "")?.[1];
  console.log(
    JSON.stringify({ code: "FAIL", step: current, line: Number(line ?? 0) }),
  );
  process.exitCode = 1;
}
