import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

const packageRoot = path.resolve(import.meta.dirname, "../..");
const builtCli = path.join(packageRoot, "dist/cli.js");
const builtIndex = path.join(packageRoot, "dist/index.js");
const tsupBin = path.join(packageRoot, "node_modules/tsup/dist/cli-default.js");

const tmpDirs: string[] = [];

// The published `bin` entries point at dist/cli.js, so the shipped behavior
// only exists after a build. Build with the package's own tsup config so the
// test never runs against a stale or missing dist.
beforeAll(() => {
  const build = spawnSync(process.execPath, [tsupBin], {
    cwd: packageRoot,
    encoding: "utf8",
  });
  if (build.status !== 0 || !fs.existsSync(builtCli)) {
    throw new Error(
      `Building @agent-native/actions failed (exit ${build.status}):\n${build.stdout}\n${build.stderr}`,
    );
  }
}, 180_000);

afterAll(() => {
  for (const dir of tmpDirs) fs.rmSync(dir, { recursive: true, force: true });
});

function makeProject(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "an-cli-bin-"));
  tmpDirs.push(dir);
  fs.mkdirSync(path.join(dir, "actions"), { recursive: true });
  fs.writeFileSync(
    path.join(dir, "actions/hello.ts"),
    [
      `import { defineAction } from ${JSON.stringify(builtIndex)};`,
      "export default defineAction({",
      '  description: "Say hello",',
      '  run: async () => ({ greeting: "hello" }),',
      "});",
      "",
    ].join("\n"),
  );
  return dir;
}

function runCli(entry: string, cwd: string, args: string[]) {
  return spawnSync(process.execPath, [entry, ...args], {
    cwd,
    encoding: "utf8",
  });
}

describe("built CLI invoked as a package bin", () => {
  it("lists actions when run through a node_modules/.bin style symlink", () => {
    const dir = makeProject();
    const binDir = path.join(dir, "node_modules/.bin");
    fs.mkdirSync(binDir, { recursive: true });
    const link = path.join(binDir, "agent-native-actions");
    fs.symlinkSync(path.relative(binDir, builtCli), link);

    const result = runCli(link, dir, ["--list"]);

    expect(result.stderr).toBe("");
    expect(result.stdout).toContain("hello");
    expect(result.stdout).toContain("Say hello");
    expect(result.status).toBe(0);
  });

  it("still runs an action when invoked by its direct path", () => {
    const dir = makeProject();

    const result = runCli(builtCli, dir, ["hello"]);

    expect(result.stderr).toBe("");
    expect(JSON.parse(result.stdout)).toEqual({ greeting: "hello" });
    expect(result.status).toBe(0);
  });
});
