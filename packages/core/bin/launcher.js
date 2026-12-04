// The tsx source fallback and mtime freshness check exist for local monorepo
// development only. Published installs ship both src and dist, and tarball
// extraction can leave .ts files newer than .js — that must never route to tsx
// (not a runtime dependency), or `npx @agent-native/core ...` fails with
// `spawn tsx ENOENT`. The `isSourceCheckout` gate is what keeps installed
// packages on the shipped dist build.

import { existsSync, statSync } from "node:fs";
import { join } from "node:path";

export const CLI_FRESHNESS_PAIRS = [
  ["src/cli/index.ts", "dist/cli/index.js"],
  ["src/cli/design-connect.ts", "dist/cli/design-connect.js"],
];

/**
 * @param {object} input
 * @param {boolean} input.isSourceCheckout Whether we run from a monorepo checkout.
 * @param {boolean} input.sourceEntryExists Whether the .ts CLI entry exists.
 * @param {boolean} input.distEntryExists Whether the compiled .js CLI entry exists.
 * @param {Array<{sourceExists: boolean, distExists: boolean, sourceMtimeMs: number, distMtimeMs: number}>} [input.freshness]
 * @returns {boolean}
 */
export function shouldUseSourceFallback({
  isSourceCheckout,
  sourceEntryExists,
  distEntryExists,
  freshness = [],
}) {
  if (!isSourceCheckout) return false;
  if (!sourceEntryExists) return false;
  if (!distEntryExists) return true;
  return freshness.some(
    (pair) =>
      pair.sourceExists &&
      pair.distExists &&
      pair.sourceMtimeMs > pair.distMtimeMs,
  );
}

function statMtimeMs(path) {
  try {
    return statSync(path).mtimeMs;
  } catch {
    return 0;
  }
}

/** @param {string} packageRoot */
export function resolveCliLaunch(packageRoot) {
  const distEntry = join(packageRoot, "dist/cli/index.js");
  const sourceEntry = join(packageRoot, "src/cli/index.ts");
  const freshness = CLI_FRESHNESS_PAIRS.map(([source, dist]) => {
    const sourcePath = join(packageRoot, source);
    const distPath = join(packageRoot, dist);
    const sourceExists = existsSync(sourcePath);
    const distExists = existsSync(distPath);
    return {
      source,
      dist,
      sourceExists,
      distExists,
      sourceMtimeMs: sourceExists ? statMtimeMs(sourcePath) : 0,
      distMtimeMs: distExists ? statMtimeMs(distPath) : 0,
    };
  });
  const input = {
    isSourceCheckout: existsSync(join(packageRoot, "tsconfig.cli.json")),
    sourceEntryExists: existsSync(sourceEntry),
    distEntryExists: existsSync(distEntry),
    freshness,
  };
  return {
    ...input,
    distEntry,
    sourceEntry,
    useSourceFallback: shouldUseSourceFallback(input),
  };
}

/** @param {string} version */
export function supportsNodeVersion(version) {
  const [major, minor] = version.split(".").map(Number);
  return major > 22 || (major === 22 && minor >= 22);
}
