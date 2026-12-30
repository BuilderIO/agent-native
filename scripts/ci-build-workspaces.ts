/**
 * Build the CI-selected workspaces in two passes. Apps that prerender at
 * build time build last, one at a time: React Router gives each prerendered
 * path a fixed 10 second request with no retry, and a full rebuild running
 * every other workspace alongside starves that request until it times out.
 *
 *   node scripts/ci-build-workspaces.ts --full
 *   node scripts/ci-build-workspaces.ts --full --include-community-templates
 *   CI_WORKSPACE_FILTERS='["...{packages/core}..."]' node scripts/ci-build-workspaces.ts
 */
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { pnpmCommand } from "./lib/pnpm-command.ts";

export function isPrerenderConfig(source: string): boolean {
  return /\bprerender\s*:/.test(source);
}

export function parseWorkspaceFilters(raw: string | undefined): string[] {
  if (!raw) {
    throw new Error(
      "CI_WORKSPACE_FILTERS is not set. Pass --full to build every workspace.",
    );
  }
  const parsed: unknown = JSON.parse(raw);
  if (
    !Array.isArray(parsed) ||
    !parsed.every((filter) => typeof filter === "string")
  ) {
    throw new Error("CI_WORKSPACE_FILTERS must be a JSON array of strings.");
  }
  return parsed;
}

const COMMUNITY_TEMPLATES_EXCLUSION = "!./community-templates/**";

/**
 * The pnpm argument lists for each pass. A full build keeps `pnpm build`'s
 * fail-fast behavior; an affected build keeps going so every failure shows.
 */
export function buildPasses(input: {
  full: boolean;
  /** A full build skips ./community-templates/** unless this is set. */
  includeCommunityTemplates?: boolean;
  filters: readonly string[];
  prerenderPackages: readonly string[];
  /**
   * An exclusion filter pulls the workspace root into `pnpm -r`, and the
   * root's own `build` is `pnpm -r build`, which would rebuild everything,
   * prerendering apps included, inside the first pass.
   */
  rootPackage: string;
}): string[][] {
  const mode = input.full ? [] : ["--no-bail", "--if-present"];
  const selection = input.filters.flatMap((filter) => ["--filter", filter]);
  const excluded = [input.rootPackage, ...input.prerenderPackages].flatMap(
    (name) => ["--filter", `!${name}`],
  );
  if (input.full && !input.includeCommunityTemplates) {
    excluded.push("--filter", COMMUNITY_TEMPLATES_EXCLUSION);
  }
  const passes = [["-r", ...mode, ...selection, ...excluded, "run", "build"]];
  if (input.prerenderPackages.length) {
    passes.push([
      "-r",
      ...mode,
      "--workspace-concurrency=1",
      ...input.prerenderPackages.flatMap((name) => ["--filter", name]),
      "run",
      "build",
    ]);
  }
  return passes;
}

function listWorkspaces(
  filters: readonly string[],
): Array<{ name?: string; path: string }> {
  const pnpm = pnpmCommand([
    "-r",
    ...filters.flatMap((filter) => ["--filter", filter]),
    "ls",
    "--depth",
    "-1",
    "--json",
  ]);
  return JSON.parse(
    execFileSync(pnpm.command, pnpm.args, {
      encoding: "utf8",
      shell: pnpm.shell,
    }),
  );
}

export function selectedPrerenderPackages(
  filters: readonly string[],
): string[] {
  return listWorkspaces(filters)
    .filter((pkg) => {
      const config = path.join(pkg.path, "react-router.config.ts");
      return (
        pkg.name &&
        existsSync(config) &&
        isPrerenderConfig(readFileSync(config, "utf8"))
      );
    })
    .map((pkg) => pkg.name as string)
    .sort();
}

// The docs site alone takes ~5 min, as long as every other shard combined.
const SOLO_SHARD_PACKAGE = "@agent-native/docs";

// Dealt first so round-robin gives each shard one; name order put all three on shard 4, 2 min behind the rest.
const HEAVY_PACKAGES = ["content", "dispatch", "slides"];
const heavyFirst = (names: readonly string[]) =>
  [...names].sort(
    (a, b) =>
      Number(HEAVY_PACKAGES.includes(b)) - Number(HEAVY_PACKAGES.includes(a)) ||
      a.localeCompare(b),
  );

/** Shard 1 builds only the docs site; the rest are dealt across shards 2..n. Without docs, every shard shares the rest. */
export function shardNames(
  names: readonly string[],
  shard: { index: number; total: number },
): string[] {
  if (shard.total < 2) return [...names].sort();
  if (!names.includes(SOLO_SHARD_PACKAGE))
    return heavyFirst(names).filter(
      (_, position) => position % shard.total === shard.index - 1,
    );
  if (shard.index === 1) return names.filter((n) => n === SOLO_SHARD_PACKAGE);
  return heavyFirst(names)
    .filter((n) => n !== SOLO_SHARD_PACKAGE)
    .filter((_, position) => position % (shard.total - 1) === shard.index - 2);
}

export function parseShard(
  argv: readonly string[],
): { index: number; total: number } | undefined {
  const arg = argv.find((value) => value.startsWith("--shard="));
  if (!arg) return undefined;
  const match = /^--shard=(\d+)\/(\d+)$/.exec(arg);
  const index = Number(match?.[1]);
  const total = Number(match?.[2]);
  if (!match || index < 1 || index > total) {
    throw new Error(
      `Invalid ${arg}: expected --shard=<i>/<n> with 1 <= i <= n.`,
    );
  }
  return { index, total };
}

function main(): void {
  const full = process.argv.includes("--full");
  const includeCommunityTemplates = process.argv.includes(
    "--include-community-templates",
  );
  const fullFilters = includeCommunityTemplates
    ? []
    : [COMMUNITY_TEMPLATES_EXCLUSION];
  let filters = full
    ? []
    : parseWorkspaceFilters(process.env.CI_WORKSPACE_FILTERS);
  const rootPackage = JSON.parse(readFileSync("package.json", "utf8")).name;
  const shard = parseShard(process.argv);
  const skipDocs = process.env.CI_SKIP_DOCS === "true";
  if (shard) {
    const mine = shardNames(
      listWorkspaces(full ? fullFilters : filters)
        .map((pkg) => pkg.name)
        .filter((name): name is string => !!name && name !== rootPackage)
        .filter((name) => !skipDocs || name !== SOLO_SHARD_PACKAGE),
      shard,
    );
    if (!mine.length) process.exit(0);
    // "name..." also builds what the workspace depends on, which each shard's
    // runner needs locally.
    filters = mine.map((name) => `${name}...`);
  }
  const prerenderPackages = selectedPrerenderPackages(
    full && !shard ? fullFilters : filters,
  );
  let failed = false;
  for (const args of buildPasses({
    full,
    includeCommunityTemplates,
    filters,
    prerenderPackages,
    rootPackage,
  })) {
    console.log(`\n$ pnpm ${args.join(" ")}`);
    const pnpm = pnpmCommand(args);
    const result = spawnSync(pnpm.command, pnpm.args, {
      stdio: "inherit",
      shell: pnpm.shell,
    });
    if (result.status === 0) continue;
    failed = true;
    if (full) break;
  }
  process.exit(failed ? 1 : 0);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
