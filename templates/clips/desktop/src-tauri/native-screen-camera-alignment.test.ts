import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../../..",
);

test("native camera bubble bounds keep the bubble on the captured display", () => {
  const cargo =
    process.env.CARGO ??
    join(
      homedir(),
      ".cargo",
      "bin",
      process.platform === "win32" ? "cargo.exe" : "cargo",
    );
  const output = execFileSync(
    cargo,
    [
      "test",
      "--manifest-path",
      "templates/clips/desktop/src-tauri/Cargo.toml",
      "--lib",
      "camera_bubble_alignment_tests",
    ],
    { cwd: repoRoot, encoding: "utf8" },
  );

  assert.match(output, /test result: ok\. 2 passed;/);
});
