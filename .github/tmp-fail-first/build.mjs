// Prepares VS Code's pinned source with the patch, using VS Code's own build steps and nothing else.
//   source: everything that the type check needs
//   app:    Electron and the client, only after a green type check
// A refused download ends it. Build output stays on the runner.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, statfsSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { guarded } from "./guarded.mjs";
import { IdentityError, plainGit, verifySource } from "./identity.mjs";
import { rawHostBlocked } from "./raw-host.mjs";

const phase = process.argv[2];
const [src, patchFile] = process.argv.slice(3).map((path) => resolve(path));
const { patchSha256, vscode } = JSON.parse(
  readFileSync(join(import.meta.dirname, "config.json"), "utf8"),
);
const temp = process.env.RUNNER_TEMP;
const tools = join(temp, "tools");
const buildLog = join(temp, `build-${phase}.log`);
Object.assign(process.env, plainGit, { LOG: buildLog });
const token = process.env.GITHUB_TOKEN;
delete process.env.GITHUB_TOKEN;

let current = "START";
function verify(name) {
  current = name;
  verifySource({
    src,
    commit: vscode.commit,
    patch: patchFile,
    sha: patchSha256,
    index: join(temp, "build-index"),
    product: vscode.productIdentity,
  });
  console.log(JSON.stringify({ step: name }));
}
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
  const seconds = Math.round((Date.now() - start) / 1000);
  console.log(JSON.stringify({ step: name, seconds }));
}

try {
  assert.equal(process.env.GITHUB_ACTIONS, "true");
  assert.equal(process.versions.node, vscode.nodeVersion);
  assert(phase === "source" || phase === "app");
  await rawHostBlocked();
  process.env.PATH = join(tools, "node_modules/.bin") + ":" + process.env.PATH;

  if (phase === "source") {
    const disk = statfsSync(temp);
    assert((disk.bavail * disk.bsize) / 1024 ** 3 >= 14);
    mkdirSync(src);
    await step("INIT", "git", "init", "-q");
    await step(
      "FETCH",
      ...["git", "fetch", "-q", "--depth", "1"],
      ...[vscode.repository, vscode.commit],
    );
    await step("CHECKOUT", "git", "checkout", "-q", "--detach", "FETCH_HEAD");
    await step("APPLY", "git", "apply", patchFile);
    const file = join(src, "product.json");
    const product = JSON.parse(readFileSync(file, "utf8"));
    writeFileSync(
      file,
      JSON.stringify({ ...product, ...vscode.productIdentity }, null, "\t") +
        "\n",
    );
    verify("SOURCE_BEFORE");
    await step(
      "PNPM",
      ...["npm", "install", "--prefix", tools, "--no-audit", "--no-fund"],
      "pnpm@" + vscode.pnpmVersion,
    );
    process.env.GITHUB_TOKEN = token; // Only for the steps that download from GitHub.
    await step("DEPENDENCIES", "pnpm", "install", "--frozen-lockfile");
    delete process.env.GITHUB_TOKEN;
  } else {
    process.env.GITHUB_TOKEN = token;
    await step("ELECTRON", "pnpm", "run", "electron");
    delete process.env.GITHUB_TOKEN;
    // Without the built-in extensions, which no test here needs.
    await step("COMPILE", "node", "build/next/build-fast.ts", "--client-only");
  }
  verify("SOURCE_AFTER");
  await rawHostBlocked();
  console.log(JSON.stringify({ code: "BUILT", phase }));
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
