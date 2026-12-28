import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { TestContext } from "node:test";

export const cli = resolve("src/cli.ts");
export const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
export function setup(
  t: TestContext,
  runnable = false,
  files: Record<string, string | Uint8Array> = {},
  prefix = join(tmpdir(), "an-mods-"),
) {
  const home = realpathSync(mkdtempSync(prefix));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const repo = join(home, "fixture");
  mkdirSync(repo);
  git(repo, "init", "-q", "-b", "main");
  const file = join(repo, "item.txt");
  writeFileSync(file, "original\n");
  writeFileSync(join(repo, "README.md"), "baseline\n");
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(join(repo, name, ".."), { recursive: true });
    writeFileSync(join(repo, name), text);
  }
  if (runnable) {
    writeFileSync(
      join(repo, "package.json"),
      JSON.stringify({ scripts: { start: "node start.js" } }),
    );
    writeFileSync(
      join(repo, "start.js"),
      'require("node:fs").writeFileSync(process.env.HOME + "/ran", process.cwd())',
    );
  }
  git(repo, "add", ".");
  git(
    repo,
    "-c",
    "user.email=test@example.invalid",
    "-c",
    "user.name=Fixture",
    "commit",
    "-qm",
    "Base",
  );
  const base = git(repo, "rev-parse", "HEAD");
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    HOME: home,
    NODE_OPTIONS:
      "--import=" + new URL("./fixtures/revocations.mjs", import.meta.url).href,
    USERPROFILE: home,
    T3CODE_HOME: join(home, ".agent-native-desktop"),
    XDG_DATA_HOME: "",
    AGENT_NATIVE_APPS_DIR: "",
    AGENT_NATIVE_MODS_CATALOG: resolve("../docs/public/mods/index.json"),
    GIT_ALLOW_PROTOCOL: "file",
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_COUNT: "1",
    GIT_CONFIG_KEY_0: "url.file://" + home + "/.insteadOf",
    GIT_CONFIG_VALUE_0: "https://github.com/example/",
    GIT_AUTHOR_NAME: "Fixture",
    GIT_AUTHOR_EMAIL: "test@example.invalid",
    GIT_COMMITTER_NAME: "Fixture",
    GIT_COMMITTER_EMAIL: "test@example.invalid",
  };
  git(home, "clone", "-q", "--bare", repo, "fixture.git");
  function call(args: string[], code = 0, cwd = home) {
    const r = spawnSync(process.execPath, [cli, ...args, "--json"], {
      cwd,
      env,
      encoding: "utf8",
    });
    assert.equal(
      r.status,
      code,
      JSON.stringify([args, r.stderr, r.stdout.slice(0, 800)]),
    );
    const result = JSON.parse(r.stdout);
    assert.equal(result.protocolVersion, 1);
    return result;
  }
  function mod(id: string, target = "item.txt") {
    const path = join(repo, target);
    const original = readFileSync(path);
    const dir = join(home, id);
    mkdirSync(dir);
    const man = {
      schemaVersion: 2,
      id,
      app: "fixture",
      version: 1,
      title: id,
      description: id,
      summary: id,
      author: "Fixture",
      base,
      kind: "source",
      defaultOn: false,
      target: { repo: "example/fixture", subdir: "." },
      metadata: {
        intent: "Include " + id,
        checks: [{ file: target, includes: id }],
      },
    };
    writeFileSync(join(dir, "mod.json"), JSON.stringify(man));
    writeFileSync(join(dir, "README.md"), id);
    writeFileSync(path, id + "\n");
    writeFileSync(
      join(dir, "changes.patch"),
      execFileSync("git", ["diff", "--full-index"], { cwd: repo }),
    );
    writeFileSync(path, original);
    return dir;
  }
  const run = (args: string[], code = 0) => call(args, code, repo);
  return { home, call, run, base, repo, mod, env };
}
