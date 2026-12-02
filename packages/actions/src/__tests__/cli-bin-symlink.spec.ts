import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { build, type Options } from "tsup";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const packageRoot = path.resolve(import.meta.dirname, "../..");

const tmpDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tmpDirs.push(dir);
  return dir;
}

let builtCli = "";

// The published `bin` entries point at the bundled CLI, so the shipped behavior
// only exists after a build. Build the CLI entry from the package's own tsup
// config into a temp dir, from tracked source every run, never touching dist.
beforeAll(async () => {
  const configPath = path.join(packageRoot, "tsup.config.ts");
  const loaded = (await import(configPath)) as { default: Options[] };
  const cliConfig = loaded.default.find(
    (item) =>
      typeof item.entry === "object" &&
      !Array.isArray(item.entry) &&
      "cli" in item.entry,
  );
  if (!cliConfig) {
    throw new Error(`No CLI entry found in ${configPath}`);
  }

  // The bundle leaves jiti, zod, and the MCP server external, so the temp
  // build dir must resolve them like an installed package would.
  const buildRoot = makeTempDir("an-cli-build-");
  fs.symlinkSync(
    path.join(packageRoot, "node_modules"),
    path.join(buildRoot, "node_modules"),
    "dir",
  );
  const outDir = path.join(buildRoot, "dist");
  await build({
    ...cliConfig,
    entry: { cli: path.join(packageRoot, "src/cli.ts") },
    tsconfig: path.join(packageRoot, "tsconfig.json"),
    config: false,
    outDir,
    clean: false,
    silent: true,
  });

  builtCli = path.join(outDir, "cli.js");
  if (!fs.existsSync(builtCli)) {
    throw new Error(`tsup did not emit ${builtCli}`);
  }
}, 180_000);

afterAll(() => {
  for (const dir of tmpDirs) fs.rmSync(dir, { recursive: true, force: true });
});

function makeProject(): string {
  const dir = makeTempDir("an-cli-bin-");
  fs.mkdirSync(path.join(dir, "actions"), { recursive: true });
  fs.writeFileSync(
    path.join(dir, "actions/hello.ts"),
    [
      "export default {",
      "  __agentNativeAction: true,",
      '  description: "Say hello",',
      '  run: async () => ({ greeting: "hello" }),',
      "};",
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

  it("can be imported by a host whose argv[1] is not a usable path", () => {
    const dir = makeProject();
    const script = `import(${JSON.stringify(pathToFileURL(builtCli).href)}).then(() => console.log("imported"))`;

    // An over-long name is not a resolvable path on any platform; the import
    // must neither crash nor run the CLI against the host's arguments.
    const result = spawnSync(
      process.execPath,
      ["-e", script, "a".repeat(5000), "--list"],
      { cwd: dir, encoding: "utf8" },
    );

    expect(result.stderr).toBe("");
    expect(result.stdout).toBe("imported\n");
    expect(result.status).toBe(0);
  });
});
