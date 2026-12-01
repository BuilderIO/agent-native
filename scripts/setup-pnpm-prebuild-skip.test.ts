import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import { parse } from "yaml";

const repoRoot = path.resolve(import.meta.dirname, "..");

type Step = {
  id?: string;
  uses?: string;
  if?: string;
  run?: string;
  with?: Record<string, string>;
};

function readSteps(file: string): Step[] {
  const action = parse(readFileSync(path.join(repoRoot, file), "utf8")) as {
    runs: { steps: Step[] };
  };
  return action.runs.steps;
}

function runSkipStep(os: string, nativeCanvasDeps: string, skip: string) {
  const step = readSteps(".github/actions/setup-pnpm/action.yml").find(
    (candidate) => candidate.id === "skip-prebuild",
  );
  assert(step?.run, "setup-pnpm has a step with id skip-prebuild");
  const home = mkdtempSync(path.join(tmpdir(), "prebuild-skip-"));
  try {
    const githubOutput = path.join(home, "github-output");
    writeFileSync(githubOutput, "");
    const script = step.run
      .replaceAll("${{ inputs.native-canvas-deps }}", nativeCanvasDeps)
      .replaceAll("${{ inputs.skip-prebuild-install }}", skip);
    const result = spawnSync("bash", ["-e", "-c", script], {
      env: {
        ...process.env,
        HOME: home,
        RUNNER_OS: os,
        GITHUB_OUTPUT: githubOutput,
      },
      encoding: "utf8",
    });
    assert.equal(result.status, 0, result.stderr);
    const rc = path.join(home, ".prebuild-installrc");
    return {
      rc: existsSync(rc) ? readFileSync(rc, "utf8") : null,
      output: readFileSync(githubOutput, "utf8"),
    };
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}

test("prebuild-install is skipped on Linux without canvas deps and on opted-in macOS only", () => {
  const skipped = { rc: '{"version":true}\n', output: "skipped=true\n" };
  const untouched = { rc: null, output: "" };
  assert.deepEqual(runSkipStep("Linux", "false", "false"), skipped);
  assert.deepEqual(runSkipStep("Linux", "true", "false"), untouched);
  assert.deepEqual(runSkipStep("macOS", "false", "false"), untouched);
  assert.deepEqual(runSkipStep("macOS", "false", "true"), skipped);
});

test("only the macOS desktop build opts into the skip, and cleanup follows it", () => {
  const desktopSetup = readSteps(
    ".github/actions/build-agent-native-desktop/action.yml",
  ).find((step) => step.uses === "./.github/actions/setup-pnpm");
  assert.equal(
    desktopSetup?.with?.["skip-prebuild-install"],
    "${{ inputs.platform == 'mac' }}",
  );
  const cleanup = readSteps(".github/actions/setup-pnpm/action.yml").find(
    (step) => step.run?.includes("rm -f"),
  );
  assert.equal(
    cleanup?.if,
    "always() && steps.skip-prebuild.outputs.skipped == 'true'",
  );
});

// The rc override cannot be limited to one package, so it is only safe while
// the packaged app ships nothing that installs through prebuild-install.
test("the packaged desktop app ships no module that installs through prebuild-install", () => {
  const builder = parse(
    readFileSync(
      path.join(repoRoot, "packages/desktop-app/electron-builder.yml"),
      "utf8",
    ),
  ) as { files: string[] };
  const shipped = builder.files.flatMap((glob) => {
    const match = /^node_modules\/((?:@[^/]+\/)?[^/*]+)\//.exec(glob);
    // The core package is a workspace link whose dist is bundled by Vite.
    return match && !match[1]!.startsWith("@agent-native/") ? [match[1]!] : [];
  });
  assert.ok(shipped.includes("node-pty"), "the shipped module list was read");

  const lock = parse(
    readFileSync(path.join(repoRoot, "pnpm-lock.yaml"), "utf8"),
  ) as {
    snapshots: Record<
      string,
      {
        dependencies?: Record<string, string>;
        optionalDependencies?: Record<string, string>;
      }
    >;
  };
  const keys = Object.keys(lock.snapshots);
  const queue = shipped.flatMap((name) => {
    const found = keys.filter((key) => key.startsWith(`${name}@`));
    assert.ok(found.length > 0, `${name} is in the lockfile`);
    return found;
  });
  const seen = new Set(queue);
  const consumers: string[] = [];
  for (const key of queue) {
    const { dependencies, optionalDependencies } = lock.snapshots[key]!;
    for (const [name, version] of Object.entries({
      ...dependencies,
      ...optionalDependencies,
    })) {
      if (name === "prebuild-install") consumers.push(key);
      const next = `${name}@${version}`;
      if (lock.snapshots[next] && !seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  assert.deepEqual(consumers, []);
});
