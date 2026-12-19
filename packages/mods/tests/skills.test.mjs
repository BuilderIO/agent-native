import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

import { skillNames } from "../src/skills.ts";

test("unattended installs explicitly select the destination even with a global installer default", (t) => {
  if (process.platform === "win32") return t.skip("Uses a POSIX npx fixture");
  const home = mkdtempSync(join(tmpdir(), "an-skills-"));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const report = skillNames.map((name) => ({
    name,
    status: "installed",
    agents: ["Codex"],
  }));
  writeFileSync(
    join(home, "npx"),
    `#!/bin/sh
printf '%s\\n' "$@" >&2
echo '${JSON.stringify(report)}'
`,
    { mode: 0o755 },
  );
  function scope(...args) {
    const result = spawnSync(
      process.execPath,
      [resolve("src/cli.ts"), "skills", "install", ...args],
      {
        cwd: home,
        env: { ...process.env, HOME: home, PATH: home },
        encoding: "utf8",
      },
    );
    assert.equal(result.status, 0, result.stderr);
    return result.stderr
      .split("\n")
      .filter((arg) => arg === "--project" || arg === "--global");
  }
  assert.deepEqual(scope("--yes", "--json"), ["--project"]);
  assert.deepEqual(scope("--global", "--yes"), ["--global"]);
  assert.deepEqual(scope(), []);
});
