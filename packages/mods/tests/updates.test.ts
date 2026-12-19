import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

test("a readable catalog cannot advertise an unreachable app until its origin returns", (t) => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), "mods-updates-")));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const origin = join(home, "fixture.git");
  const env = {
    ...process.env,
    HOME: home,
    USERPROFILE: home,
    AGENT_NATIVE_APPS_DIR: join(home, "apps"),
    GIT_ALLOW_PROTOCOL: "file",
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: join(home, ".gitconfig"),
    GIT_CONFIG_COUNT: "1",
    GIT_CONFIG_KEY_0: "url." + pathToFileURL(origin).href + ".insteadOf",
    GIT_CONFIG_VALUE_0: "https://github.com/example/fixture.git",
  };
  const run = (cwd: string, bin: string, ...args: string[]) =>
    execFileSync(bin, args, { cwd, env, encoding: "utf8" }).trim();
  const cli = (...args: string[]) =>
    JSON.parse(
      run(
        home,
        process.execPath,
        join(import.meta.dirname, "../src/cli.ts"),
        ...args,
        "--json",
      ),
    );
  function revision(message: string) {
    run(
      origin,
      "git",
      "-c",
      "user.name=Fixture",
      "-c",
      "user.email=test@example.invalid",
      "commit",
      "--allow-empty",
      "-qm",
      message,
    );
    return run(origin, "git", "rev-parse", "HEAD");
  }
  run(home, "git", "init", "-qb", "main", origin);
  const base = revision("installed");
  const { root } = cli("install", "example/fixture");
  const latest = revision("available");
  const catalog = join(home, "catalog.json");
  writeFileSync(
    catalog,
    JSON.stringify({
      schemaVersion: 1,
      desktop: base,
      apps: [
        {
          id: "fixture",
          name: "Fixture",
          repo: "example/fixture",
          base: latest,
        },
      ],
      mods: [],
    }),
  );
  const check = () => cli("update", "--check", "--catalog", catalog).reports[0];
  renameSync(origin, origin + ".away");
  assert.equal(check().skipped, "offline");
  renameSync(origin + ".away", origin);
  assert.equal(check().latest, latest);
  assert.equal(run(root, "git", "rev-parse", "HEAD"), base);
});
