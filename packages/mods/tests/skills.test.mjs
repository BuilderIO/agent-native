import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

import { skillNames } from "../src/skills.ts";

test("unattended installs select the scope and require all skills for each reported agent", (t) => {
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
/bin/cat diagnostics >&2
/bin/cat report.json
`,
    { mode: 0o755 },
  );
  let diagnostics = "";
  function install(...args) {
    writeFileSync(join(home, "diagnostics"), diagnostics);
    writeFileSync(join(home, "report.json"), JSON.stringify(report));
    return spawnSync(
      process.execPath,
      [resolve("src/cli.ts"), "skills", "install", ...args],
      {
        cwd: home,
        env: { ...process.env, HOME: home, PATH: home },
        encoding: "utf8",
      },
    );
  }
  function scope(...args) {
    const result = install(...args);
    assert.equal(result.status, 0, result.stderr);
    return result.stderr
      .split("\n")
      .filter((arg) => arg === "--project" || arg === "--global");
  }
  assert.deepEqual(scope("--yes", "--json"), ["--project"]);
  assert.deepEqual(scope("--global", "--yes"), ["--global"]);
  assert.deepEqual(scope(), []);

  // The installer omits a target entirely when every category conflicts.
  diagnostics = skillNames
    .map(
      (name) =>
        `│  \x1b[31mconflicts with category:\x1b[39m Claude Code (${name}/ contains nested) │`,
    )
    .join("\n");
  const omitted = install("--yes", "--json");
  assert.equal(omitted.status, 1, omitted.stdout);
  assert.deepEqual(JSON.parse(omitted.stdout).missing, skillNames);
  assert.ok(omitted.stderr.includes(diagnostics));
  diagnostics = "";

  // A category directory can block a skill for only one of two agents.
  report[0].agents = ["Claude Code"];
  report[2].agents = ["Claude Code", "Codex"];
  report[3].agents = ["Codex", "Claude Code"];
  for (const entry of report.slice(4)) entry.agents.push("Claude Code");
  const partial = install("--yes", "--json");
  assert.equal(partial.status, 1, partial.stdout);
  const receipt = JSON.parse(partial.stdout);
  assert.deepEqual(receipt.missing, skillNames.slice(0, 2));
  assert.deepEqual(receipt.skills, skillNames.slice(2));

  report[0].agents.push("Codex");
  report[1].agents.push("Claude Code");
  const repaired = install("--yes", "--json");
  assert.equal(repaired.status, 0, repaired.stderr);
  assert.deepEqual(JSON.parse(repaired.stdout).skills, skillNames);
});
