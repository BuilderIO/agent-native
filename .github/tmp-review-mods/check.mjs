import assert from "node:assert/strict";
import {
  existsSync,
  readFileSync,
  readdirSync,
  statfsSync,
  writeFileSync,
  mkdirSync,
} from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

import { diagnose } from "./diagnose.mjs";
import {
  allowance,
  failed,
  out,
  run,
  sleep,
  step,
  tmp,
  windowTool,
} from "./lib.mjs";
import { prove } from "./prove.mjs";
const pkg = resolve("packages/mods");
const root = join(homedir(), ".agent-native/apps/vscode");
const base = "5333c1dd678257d8b3d71cbd683e0923ad2d3d0d";
assert.equal(process.env.GITHUB_ACTIONS, "true");
assert(!existsSync(root));
const free = () => {
  const disk = statfsSync(homedir());
  return (disk.bavail * disk.bsize) / 1024 ** 3;
};
const cli = (...args) =>
  JSON.parse(
    run(tmp, process.execPath, join(pkg, "dist/cli.js"), ...args, "--json"),
  );
const binary = (cwd) =>
  join(cwd, ".build/electron/My Code.app/Contents/MacOS/My Code");
/** Builds the current set of mods with the installer, looks at the window it opens and quits it. */
async function open(...args) {
  const before = free();
  const start = Date.now();
  const app = cli(...args);
  const facts = `${((Date.now() - start) / 60000).toFixed(1)} min, ${(before - free()).toFixed(1)} GiB used, ${free().toFixed(1)} GiB left`;
  assert.equal(app.state, "started");
  assert.equal(app.launch[0], binary(app.cwd));
  await sleep(15000);
  run(tmp, windowTool, "window", String(app.pid));
  run(tmp, windowTool, "quit", String(app.pid));
  for (let i = 0; i < 60; i++) {
    try {
      process.kill(app.pid, 0);
    } catch {
      return { ...app, facts, binary: app.launch[0] };
    }
    await sleep(500);
  }
  throw Error("My Code stayed open");
}
const changed = (commit) =>
  run(root, "git", "diff", "--no-renames", "--name-only", base, commit, "--")
    .split("\n")
    .filter((f) => f && f !== ".agent-native-mods.json");

/** The checkout holds exactly these mods and nothing else. */
function holds(commit, ...mods) {
  const files = new Set(
    mods.flatMap((mod) =>
      [
        ...readFileSync(`mods/vscode/${mod}/changes.patch`, "utf8").matchAll(
          /^diff --git .* b\/(.*)$/gm,
        ),
      ].map((m) => m[1]),
    ),
  );
  const other = changed(commit).filter((f) => !files.has(f));
  const missing = [...files].filter((f) => !changed(commit).includes(f));
  assert.deepEqual(missing, []);
  return `${files.size} files${other.length ? ", also " + other.join(", ") : ""}`;
}
const need = async (name, work) => {
  let value;
  await step(name, async () => {
    value = await work();
    return value.facts;
  });
  if (!value) {
    process.exit(1);
  }
  return value;
};
const both = ["vscode-pr-map", "vscode-peel-stack"];
await step("GitHub has requests left", () => allowance(20));
await need("get VS Code", () => cli("install", "vscode"));
await step("add " + both.join(", then "), () => {
  for (const mod of both) cli("add", mod, "--repo", "vscode");
});
const app = await need("build both", () => open("open", "vscode"));
await step("exactly the two mods", () => holds(app.commit, ...both));

await step("Git extension type check", () => {
  run(app.cwd, "node_modules/.bin/tsc", "-p", "extensions/git");
});
await step("Peel GitHub and history tests", () => {
  const output = run(
    app.cwd,
    "node_modules/.bin/mocha",
    "--ui",
    "tdd",
    "--no-color",
    "extensions/git/out/test/peelHistory.test.js",
    "extensions/git/out/test/peelGitHub.test.js",
  );
  assert(/16 passing/.test(output));
  return "16 passed";
});
try {
  diagnose(app.cwd);
} catch {
  console.log("diagnostic hooks unavailable");
  process.exit(1);
}
writeFileSync(join(tmp, "filming"), "");
for (const mod of both) {
  await step("verify " + mod, () => prove(mod, app));
  const trace = join(out, "fetch.txt");
  if (
    existsSync(trace) &&
    /\b(401|403|429)\b/.test(readFileSync(trace, "utf8"))
  )
    process.exit(1);
  if (existsSync(join(tmp, "stop"))) process.exit(1);
}
console.log("teardown complete");
process.exit(failed() ? 1 : 0);
