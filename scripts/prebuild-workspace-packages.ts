#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";

import { prepareBundles, stageBundles } from "./ci-tsup-cache.ts";
import { pnpmCommand } from "./lib/pnpm-command.ts";

type PrebuildMode = "agentkit-acceptance" | "dev" | "postinstall";

interface PackageTarget {
  id: string;
  name: string;
  dir: string;
  expectedOutputs: string[];
  tsBuildInfoFiles?: string[];
}

const sourceExtensions = [".ts", ".tsx", ".mts", ".cts"];

function wildcardDistOutputs(packageDir: string, exportPath: string): string[] {
  const firstStar = exportPath.indexOf("*");
  if (firstStar === -1 || exportPath.indexOf("*", firstStar + 1) !== -1) {
    return [];
  }

  const distPrefix = exportPath.slice(0, firstStar);
  const distSuffix = exportPath.slice(firstStar + 1);
  if (!distPrefix.startsWith("./dist/") || distSuffix !== ".js") return [];

  const sourceDir = path.join(
    packageDir,
    distPrefix.replace("./dist/", "src/"),
  );
  if (!existsSync(sourceDir)) return [];

  const outputs: string[] = [];
  for (const entry of readdirSync(sourceDir, { withFileTypes: true })) {
    if (!entry.isFile()) continue;

    const sourceName = entry.name;
    if (
      sourceName.endsWith(".d.ts") ||
      sourceName.includes(".spec.") ||
      sourceName.includes(".test.")
    ) {
      continue;
    }

    const extension = sourceExtensions.find((candidate) =>
      sourceName.endsWith(candidate),
    );
    if (!extension) continue;

    outputs.push(
      `${distPrefix.slice(2)}${sourceName.slice(0, -extension.length)}${distSuffix}`,
    );
  }

  return outputs;
}

function exportedDistOutputs(packageDir: string): string[] {
  const packageJson = JSON.parse(
    readFileSync(path.join(packageDir, "package.json"), "utf8"),
  ) as {
    exports?: unknown;
  };
  const outputs = new Set<string>();

  function collect(value: unknown): void {
    if (typeof value === "string") {
      if (value.startsWith("./dist/")) {
        if (value.includes("*")) {
          for (const output of wildcardDistOutputs(packageDir, value)) {
            outputs.add(output);
          }
        } else {
          outputs.add(value.slice(2));
        }
      }
      return;
    }

    if (Array.isArray(value)) {
      for (const item of value) collect(item);
      return;
    }

    if (value && typeof value === "object") {
      for (const item of Object.values(value)) collect(item);
    }
  }

  collect(packageJson.exports);
  return [...outputs].sort();
}

const targets: PackageTarget[] = [
  {
    id: "actions",
    name: "@agent-native/actions",
    dir: "packages/actions",
    expectedOutputs: [
      ...exportedDistOutputs("packages/actions"),
      "dist/cli.js",
    ],
  },
  {
    id: "agentkit",
    name: "@agent-native/agentkit",
    dir: "packages/agentkit",
    expectedOutputs: exportedDistOutputs("packages/agentkit"),
    tsBuildInfoFiles: ["node_modules/.cache/tsbuildinfo/agentkit.tsbuildinfo"],
  },
  {
    id: "recap-cli",
    name: "@agent-native/recap-cli",
    dir: "packages/recap-cli",
    expectedOutputs: [
      ...exportedDistOutputs("packages/recap-cli"),
      "dist/cli.js",
    ],
    tsBuildInfoFiles: ["node_modules/.cache/tsbuildinfo/recap-cli.tsbuildinfo"],
  },
  {
    id: "shared-app-config",
    name: "@agent-native/shared-app-config",
    dir: "packages/shared-app-config",
    expectedOutputs: exportedDistOutputs("packages/shared-app-config"),
    tsBuildInfoFiles: [
      "node_modules/.cache/tsbuildinfo/shared-app-config.tsbuildinfo",
    ],
  },
  {
    id: "design-system",
    name: "@agent-native/design-system",
    dir: "packages/design-system",
    expectedOutputs: exportedDistOutputs("packages/design-system"),
    tsBuildInfoFiles: [
      "node_modules/.cache/tsbuildinfo/design-system.tsbuildinfo",
    ],
  },
  {
    id: "toolkit",
    name: "@agent-native/toolkit",
    dir: "packages/toolkit",
    expectedOutputs: exportedDistOutputs("packages/toolkit"),
    tsBuildInfoFiles: ["node_modules/.cache/tsbuildinfo/toolkit.tsbuildinfo"],
  },
  {
    id: "core",
    name: "@agent-native/core",
    dir: "packages/core",
    expectedOutputs: [
      ...exportedDistOutputs("packages/core"),
      "dist/cli/index.js",
    ],
    tsBuildInfoFiles: [
      "node_modules/.cache/tsbuildinfo/core.tsbuildinfo",
      "node_modules/.cache/tsbuildinfo/core-cli.tsbuildinfo",
    ],
  },
  {
    id: "creative-context",
    name: "@agent-native/creative-context",
    dir: "packages/creative-context",
    expectedOutputs: exportedDistOutputs("packages/creative-context"),
    tsBuildInfoFiles: [
      "node_modules/.cache/tsbuildinfo/creative-context.tsbuildinfo",
    ],
  },
  {
    id: "code-agents-ui",
    name: "@agent-native/code-agents-ui",
    dir: "packages/code-agents-ui",
    expectedOutputs: exportedDistOutputs("packages/code-agents-ui"),
    tsBuildInfoFiles: [
      "node_modules/.cache/tsbuildinfo/code-agents-ui.tsbuildinfo",
    ],
  },
  {
    id: "migrate",
    name: "@agent-native/migrate",
    dir: "packages/migrate",
    expectedOutputs: exportedDistOutputs("packages/migrate"),
    tsBuildInfoFiles: ["node_modules/.cache/tsbuildinfo/migrate.tsbuildinfo"],
  },
  {
    id: "pinpoint",
    name: "@agent-native/pinpoint",
    dir: "packages/pinpoint",
    expectedOutputs: [
      ...exportedDistOutputs("packages/pinpoint"),
      "dist/cli.js",
    ],
  },
  {
    id: "scheduling",
    name: "@agent-native/scheduling",
    dir: "packages/scheduling",
    expectedOutputs: exportedDistOutputs("packages/scheduling"),
    tsBuildInfoFiles: [
      "node_modules/.cache/tsbuildinfo/scheduling.tsbuildinfo",
    ],
  },
  {
    id: "embedding",
    name: "@agent-native/embedding",
    dir: "packages/embedding",
    expectedOutputs: exportedDistOutputs("packages/embedding"),
    tsBuildInfoFiles: ["node_modules/.cache/tsbuildinfo/embedding.tsbuildinfo"],
  },
  {
    id: "otel",
    name: "@agent-native/otel",
    dir: "packages/otel",
    expectedOutputs: exportedDistOutputs("packages/otel"),
    tsBuildInfoFiles: ["node_modules/.cache/tsbuildinfo/otel.tsbuildinfo"],
  },
  {
    id: "dispatch",
    name: "@agent-native/dispatch",
    dir: "packages/dispatch",
    expectedOutputs: exportedDistOutputs("packages/dispatch"),
    tsBuildInfoFiles: ["node_modules/.cache/tsbuildinfo/dispatch.tsbuildinfo"],
  },
];

const modeTargets: Record<PrebuildMode, string[]> = {
  "agentkit-acceptance": ["agentkit", "design-system", "toolkit", "core"],
  dev: [
    "actions",
    "agentkit",
    "recap-cli",
    "shared-app-config",
    "design-system",
    "toolkit",
    "core",
    "creative-context",
    "code-agents-ui",
    "scheduling",
    "dispatch",
    "pinpoint",
    "otel",
  ],
  postinstall: [
    "actions",
    "agentkit",
    "recap-cli",
    "shared-app-config",
    "design-system",
    "toolkit",
    "core",
    "creative-context",
    "code-agents-ui",
    "migrate",
    "pinpoint",
    "scheduling",
    "embedding",
    "dispatch",
    "otel",
  ],
};

function readMode(): PrebuildMode {
  const raw = process.argv[2] ?? "dev";
  if (raw === "agentkit-acceptance" || raw === "dev" || raw === "postinstall") {
    return raw;
  }
  console.error(
    `[prebuild-workspace-packages] Unknown mode "${raw}". Use agentkit-acceptance, dev, or postinstall.`,
  );
  process.exit(1);
}

function firstMissingOutput(target: PackageTarget): string | null {
  for (const output of target.expectedOutputs) {
    if (!existsSync(path.join(target.dir, output))) return output;
  }
  return null;
}

function clearStaleBuildInfo(
  target: PackageTarget,
  options: { force: boolean },
): void {
  const missingOutput = firstMissingOutput(target);
  if (!missingOutput && !options.force) return;

  const removed: string[] = [];
  for (const buildInfo of target.tsBuildInfoFiles ?? []) {
    const buildInfoPath = path.join(target.dir, buildInfo);
    if (!existsSync(buildInfoPath)) continue;
    rmSync(buildInfoPath, { force: true });
    removed.push(path.join(target.dir, buildInfo));
  }

  if (removed.length > 0) {
    console.log(
      options.force
        ? `[prebuild-workspace-packages] ${target.name}: removed incremental state for a deterministic acceptance build: ${removed.join(", ")}`
        : `[prebuild-workspace-packages] ${target.name}: ${path.join(
            target.dir,
            missingOutput!,
          )} is missing; removed stale ${removed.join(", ")}`,
    );
  }
}

const mode = readMode();
const modeSelection = modeTargets[mode].map((id) => {
  const target = targets.find((candidate) => candidate.id === id);
  if (!target) throw new Error(`Unknown prebuild target: ${id}`);
  return target;
});
// The CI dist cache restores node_modules/.cache, so that alone doesn't mean pnpm installed the package.
const isInstalled = (target: PackageTarget) => {
  const modules = path.join(target.dir, "node_modules");
  return (
    existsSync(modules) &&
    readdirSync(modules).some((entry) => entry !== ".cache")
  );
};
const selectedTargets =
  mode === "postinstall" ? modeSelection.filter(isInstalled) : modeSelection;
const skippedTargets = modeSelection.filter(
  (target) => !selectedTargets.includes(target),
);

if (skippedTargets.length > 0) {
  console.log(
    `[prebuild-workspace-packages] Skipping packages this install left out: ${skippedTargets
      .map((target) => target.name)
      .join(", ")}`,
  );
}
if (selectedTargets.length === 0) process.exit(0);

const docsWorkspaceSha = process.env.AGENT_NATIVE_DOCS_WORKSPACE_SHA;
if (
  mode === "postinstall" &&
  process.env.GITHUB_ACTIONS === "true" &&
  docsWorkspaceSha &&
  /^[0-9a-f]{40}$/.test(docsWorkspaceSha) &&
  docsWorkspaceSha === process.env.AGENT_NATIVE_BUILD_ID &&
  skippedTargets.length === 0 &&
  selectedTargets.every((target) => !firstMissingOutput(target))
) {
  console.log(
    "[prebuild-workspace-packages] Reusing the packages built for the docs migration.",
  );
  process.exit(0);
}

for (const target of selectedTargets) {
  clearStaleBuildInfo(target, { force: mode === "agentkit-acceptance" });
}

const bundleMode = process.env.AGENT_NATIVE_CI_BUNDLES;
const bundles = selectedTargets.filter(
  (target) => target.id === "actions" || target.id === "pinpoint",
);
const useBundles =
  mode === "postinstall" &&
  process.env.GITHUB_ACTIONS === "true" &&
  skippedTargets.length === 0 &&
  (bundleMode === "restore" || bundleMode === "publish");
let buildTargets = selectedTargets;
if (useBundles && prepareBundles(bundles, bundleMode)) {
  console.log(
    "[prebuild-workspace-packages] Reusing verified Actions and Pinpoint bundles.",
  );
  buildTargets = selectedTargets.filter((target) => !bundles.includes(target));
} else if (useBundles && bundleMode === "restore") {
  console.warn(
    "[prebuild-workspace-packages] Incomplete or changed CI bundles. Rebuilding.",
  );
}

const filters = buildTargets.flatMap((target) => ["--filter", target.name]);
console.log(
  `[prebuild-workspace-packages] Building ${buildTargets
    .map((target) => target.name)
    .join(", ")}`,
);
const pnpm = pnpmCommand([...filters, "run", "build"]);
execFileSync(pnpm.command, pnpm.args, {
  cwd: process.cwd(),
  stdio: "inherit",
  shell: pnpm.shell,
});

if (useBundles && bundleMode === "publish") stageBundles(bundles);
