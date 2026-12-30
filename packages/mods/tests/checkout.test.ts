import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { git, setup } from "./cli-fixture.ts";

test("first launch offers a managed copy or a remembered clone and honors an explicit path", (t) => {
  const { home, env } = setup(t, true);
  const clone = join(home, "fixture");
  git(
    clone,
    "remote",
    "add",
    "origin",
    "https://github.com/example/fixture.git",
  );
  const url = new URL("../src/checkout.ts", import.meta.url).href;
  const run = (input: string, path?: string) =>
    spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `
      import { launchTarget } from ${JSON.stringify(url)};
      const target = { id: "fixture", name: "Fixture", repo: "example/fixture" };
      const choice = await launchTarget(target, undefined, ${JSON.stringify(path)}, true);
      choice.remember?.();
      console.log(choice.current?.root ?? "managed");
    `,
      ],
      { env, cwd: home, input, encoding: "utf8", timeout: 10000 },
    );

  const cancel = run("q\n");
  assert.notEqual(cancel.status, 0);
  assert.match(cancel.stderr, /Cancelled/);
  assert.equal(existsSync(join(home, ".agent-native/apps/fixture")), false);
  const first = run("\n");
  assert.equal(first.status, 0, first.stderr);
  assert.match(first.stderr, /1\. .*recommended/);
  assert.match(first.stderr, /2\. .*clone/);
  assert.equal(first.stdout.trim(), "managed");
  const chosen = run("2\n~/fixture\n");
  assert.equal(chosen.status, 0, chosen.stderr);
  assert.equal(chosen.stdout.trim(), clone);
  const saved = run("");
  assert.equal(saved.stdout.trim(), clone);
  assert.equal(saved.stderr, "");
  const explicit = run("", clone);
  assert.equal(explicit.status, 0, explicit.stderr);
  assert.equal(explicit.stderr, "");
  assert.equal(explicit.stdout.trim(), clone);
});
