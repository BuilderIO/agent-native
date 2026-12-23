// Builds My Code from VS Code's pinned source with the mod, using VS Code's own three build steps and nothing else.
// A refused download ends it. Build output stays on the runner.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, statfsSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { guarded } from "./guarded.mjs";
import { IdentityError, plainGit, verifySource } from "./identity.mjs";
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
Object.assign(process.env, plainGit, { LOG: buildLog });
const token = process.env.GITHUB_TOKEN;
delete process.env.GITHUB_TOKEN;
/** Right after the patch, so a wrong source ends the run early, and again after the build. */
function verify(name) {
  current = name;
  verifySource({
    src,
    commit: vscode.commit,
    patch: patchFile,
    sha: mod.patchSha256,
    index: join(process.env.RUNNER_TEMP, "build-index"),
    product: vscode.productIdentity,
  });
  console.log(JSON.stringify({ step: name }));
}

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
  mkdirSync(src);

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
  verify("SOURCE_BEFORE");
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
  process.env.GITHUB_TOKEN = token; // Only for the two steps that download from GitHub.
  await step("DEPENDENCIES", "pnpm", "install", "--frozen-lockfile");
  await step("ELECTRON", "pnpm", "run", "electron");
  delete process.env.GITHUB_TOKEN;
  await step("COMPILE", "pnpm", "run", "build-fast");
  verify("SOURCE_AFTER");
  await rawHostBlocked();
  console.log(JSON.stringify({ code: "BUILT" }));
} catch (error) {
  if (error instanceof IdentityError)
    console.log(
      JSON.stringify({ code: "IDENTITY", result: error.code, ...error.fields }),
    );
  const line = /build\.mjs:(\d+)/.exec(error?.stack ?? "")?.[1];
  console.log(
    JSON.stringify({ code: "FAIL", step: current, line: Number(line ?? 0) }),
  );
  process.exitCode = 1;
}
