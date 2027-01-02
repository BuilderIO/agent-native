import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const upstreamRevision = "99f845c691382f9d6e38d224cd19b617ac49096d";
const cargoTarget = join(tmpdir(), "deckcraft-edge-autoscroll-target");
const regressionName = "dragging_slides_to_both_edges_scrolls_to_each_end";

function run(command: string, args: string[], cwd: string) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    env: {
      ...process.env,
      CARGO_BUILD_JOBS: process.env.CARGO_BUILD_JOBS ?? "4",
      CARGO_TERM_QUIET: "true",
      CARGO_TARGET_DIR: cargoTarget,
    },
    maxBuffer: 32 << 20,
    stdio: ["ignore", "pipe", "pipe"],
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(
      `${command} ${args.join(" ")} failed:\n${result.stdout}\n${result.stderr}`,
    );
  }
  return result.stdout;
}

test("DeckCraft edge drags scroll to both ends of the slide list", (t) => {
  const source = mkdtempSync(join(tmpdir(), "deckcraft-edge-autoscroll-"));
  t.after(() => rmSync(source, { recursive: true, force: true }));

  run("git", ["init", "-q", source], repoRoot);
  run(
    "git",
    [
      "-C",
      source,
      "fetch",
      "-q",
      "--depth=1",
      "https://github.com/storytold/deckcraft.git",
      upstreamRevision,
    ],
    repoRoot,
  );
  run(
    "git",
    ["-C", source, "checkout", "-q", "--detach", "FETCH_HEAD"],
    repoRoot,
  );

  const patches = join(repoRoot, "mods/deckcraft");
  for (const patch of readdirSync(patches)
    .filter((file) => file.endsWith(".patch"))
    .sort()) {
    run("git", ["-C", source, "apply", resolve(patches, patch)], repoRoot);
  }
  const tests = join(patches, "tests");
  for (const patch of readdirSync(tests)
    .filter((file) => file.endsWith(".patch"))
    .sort()) {
    run("git", ["-C", source, "apply", resolve(tests, patch)], repoRoot);
  }

  const output = run(
    "cargo",
    [
      "test",
      "--quiet",
      "--locked",
      "--manifest-path",
      "crates/ui-egui/Cargo.toml",
      regressionName,
    ],
    source,
  );
  assert.match(output, /1 passed; 0 failed/);
});
