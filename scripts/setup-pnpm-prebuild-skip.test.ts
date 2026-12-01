import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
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

const setupSteps = readSteps(".github/actions/setup-pnpm/action.yml");

function requireStep(predicate: (step: Step) => boolean, what: string): Step {
  const step = setupSteps.find(predicate);
  assert(step?.run, `setup-pnpm has ${what}`);
  return step;
}

function bash(script: string, env: Record<string, string>) {
  const result = spawnSync("bash", ["-e", "-c", script], {
    env: { ...process.env, ...env },
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr);
}

// The pnpm store holds the exact prebuild-install canvas installs with, even
// after a --ignore-scripts install.
function prebuildInstallBin(): string {
  const store = path.join(repoRoot, "node_modules/.pnpm");
  const dir = readdirSync(store).find((name) =>
    name.startsWith("prebuild-install@"),
  );
  assert(dir, "prebuild-install is installed");
  return path.join(store, dir, "node_modules/prebuild-install/bin.js");
}

// Runs prebuild-install for a package whose binary host is a closed local port.
// With the rc override it exits 0 before looking for a binary; without it, it
// fails to connect, offline, which is what makes the exit code tell them apart.
function prebuildInstallExit(home: string, cwd: string): number | null {
  writeFileSync(
    path.join(cwd, "package.json"),
    JSON.stringify({
      name: "native-addon",
      version: "1.0.0",
      binary: {
        napi_versions: [7],
        host: "http://127.0.0.1:9",
        remote_path: "prebuilds",
        package_name: "addon.tar.gz",
      },
    }),
  );
  return spawnSync(process.execPath, [prebuildInstallBin(), "-r", "napi"], {
    cwd,
    env: { ...process.env, HOME: home, USERPROFILE: home },
    encoding: "utf8",
  }).status;
}

// Runs the real skip step, prebuild-install, and, when GitHub would run it,
// the real cleanup step, against one home directory.
function installOverride(os: string, nativeCanvasDeps: string, skip: string) {
  const skipStep = requireStep(
    (step) => step.id === "skip-prebuild",
    "a skip-prebuild step",
  );
  const cleanupStep = requireStep(
    (step) => step.run?.includes("rm -f") === true,
    "a cleanup step",
  );
  const home = mkdtempSync(path.join(tmpdir(), "prebuild-skip-"));
  try {
    const cwd = path.join(home, "pkg");
    mkdirSync(cwd);
    const githubOutput = path.join(home, "github-output");
    writeFileSync(githubOutput, "");
    const rc = path.join(home, ".prebuild-installrc");
    writeFileSync(rc, '{"unrelated":true}\n');
    const env = { HOME: home, RUNNER_OS: os, GITHUB_OUTPUT: githubOutput };
    bash(
      skipStep
        .run!.replaceAll("${{ inputs.native-canvas-deps }}", nativeCanvasDeps)
        .replaceAll("${{ inputs.skip-prebuild-install }}", skip),
      env,
    );
    const skipped =
      /^skipped=(.*)$/m.exec(readFileSync(githubOutput, "utf8"))?.[1] ?? "";
    const during = prebuildInstallExit(home, cwd);

    // Evaluate the cleanup condition with the output the skip step emitted.
    const condition = (cleanupStep.if ?? "true")
      .replace("always()", "true")
      .replace("steps.skip-prebuild.outputs.skipped", JSON.stringify(skipped));
    const cleanupRuns = Function(`return (${condition})`)() as boolean;
    if (cleanupRuns) bash(cleanupStep.run!, env);

    return {
      during,
      cleanupRuns,
      rcAfter: existsSync(rc) ? readFileSync(rc, "utf8") : null,
      after: prebuildInstallExit(home, cwd),
    };
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}

test("prebuild-install is a no-op only while the override is installed, and cleanup removes it", () => {
  const preexisting = '{"unrelated":true}\n';
  for (const [os, deps, skip, overridden] of [
    ["Linux", "false", "false", true],
    ["Linux", "true", "false", false],
    ["macOS", "false", "false", false],
    ["macOS", "false", "true", true],
  ] as const) {
    const result = installOverride(os, deps, skip);
    const label = `${os} native-canvas-deps=${deps} skip=${skip}`;
    assert.equal(result.during === 0, overridden, `${label}: during install`);
    assert.equal(result.cleanupRuns, overridden, label);
    // A job that never set the override leaves whatever rc the runner had.
    assert.equal(result.rcAfter, overridden ? null : preexisting, label);
    assert.notEqual(result.after, 0, `${label}: after cleanup`);
  }
});

test("only the macOS desktop build opts into the skip", () => {
  const desktopSetup = readSteps(
    ".github/actions/build-agent-native-desktop/action.yml",
  ).find((step) => step.uses === "./.github/actions/setup-pnpm");
  const value = desktopSetup?.with?.["skip-prebuild-install"];
  assert(value, "the desktop build passes skip-prebuild-install");
  const expression = /^\$\{\{(.*)\}\}$/.exec(value)?.[1];
  assert(expression, `${value} is a single expression`);
  for (const platform of ["mac", "windows", "linux"]) {
    const optedIn = Function(
      `return (${expression.replace("inputs.platform", JSON.stringify(platform))})`,
    )() as boolean;
    assert.equal(optedIn, platform === "mac", platform);
  }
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
