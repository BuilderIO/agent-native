#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  readFileSync,
  readdirSync,
  type Dirent,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  CORE_SPEC_FILTER,
  GIT_DIFF_MAX_BUFFER,
  VISUAL_TEST_PACKAGES,
  isDocsPath,
  isInstructionPath,
  isStandaloneE2eRunner,
  normalizeChangedPath,
} from "./ci-change-scope.ts";
import {
  loadTimings,
  WALL_PREFIX,
  WALL_RATIO_PREFIX,
  type TestTimings,
} from "./ci-test-timings.ts";
import { pnpmCommand } from "./lib/pnpm-command.ts";

const ROOT = process.cwd();
const CORE = "@agent-native/core";
const LANES = Math.max(1, Number(process.env.LANES || 5));
const MAX_PIECE_OF_LANE = 1 / 3;

const PACKAGE_PARENTS = ["packages", "templates"];
const COMMUNITY_TEMPLATES_PARENT = "community-templates";
const NESTED_TEMPLATE_DIRS = ["desktop", "chrome-extension"];
const CORE_FORCE_FULL_TEST_PATHS = new Set([
  "packages/core/src/vitest-config.ts",
  "packages/core/vitest.config.ts",
  "vitest.shared.ts",
]);
const FAST_TEST_EXCLUDES = [
  "**/*.db.test.ts",
  "**/*.integration.spec.ts",
  "**/*.integration.test.ts",
  "**/*.e2e.spec.ts",
  "**/*.e2e.test.ts",
  "**/e2e/**",
  "**/*.live.spec.ts",
  "**/*.live.test.ts",
  "**/*.perf.spec.ts",
  "**/*.perf.test.ts",
  "**/create-e2e.spec.ts",
] as const;

const TEST_FILE_RE = /\.(test|spec)\.(c|m)?[jt]sx?$/;
const SLOW_FILE_RE =
  /\.(db\.test|integration\.spec|integration\.test|e2e\.spec|e2e\.test|live\.spec|live\.test|perf\.spec|perf\.test)\.[cm]?[jt]sx?$/;
const SKIP_DIRS = new Set([
  "node_modules",
  "dist",
  ".git",
  ".turbo",
  ".nitro",
  ".output",
  "coverage",
  "e2e", // excluded from fast tests via **/e2e/**
]);

interface Pkg {
  name: string;
  dir: string;
  shardable: boolean;
}

interface TestFile {
  file: string;
  weight: number;
  seconds?: number;
}

interface WeightedPkg {
  name: string;
  dir?: string;
  files: number;
  shardable?: boolean;
  tests?: readonly TestFile[];
  startup?: number;
}

interface LaneItem {
  name: string;
  files: number;
  shard?: string;
  tests?: string[];
}

type PnpmWorkspace = {
  name?: unknown;
};

function readPackageShardMinimums(
  raw: string | undefined,
  packages: readonly Pkg[],
  laneCount: number,
): ReadonlyMap<string, number> | undefined {
  if (raw === undefined) return;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("CI_MIN_PACKAGE_SHARDS must be valid JSON");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("CI_MIN_PACKAGE_SHARDS must be a JSON object");
  }
  const minimums = new Map<string, number>();
  for (const [name, count] of Object.entries(
    parsed as Record<string, unknown>,
  )) {
    if (
      typeof count !== "number" ||
      !Number.isSafeInteger(count) ||
      !Number.isSafeInteger(laneCount) ||
      count < 2 ||
      count > laneCount
    ) {
      throw new Error(
        `CI_MIN_PACKAGE_SHARDS for ${name} must be an integer from 2 to ${laneCount}`,
      );
    }
    if (
      name === CORE ||
      !packages.some((pkg) => pkg.name === name && pkg.shardable)
    ) {
      throw new Error(
        `CI_MIN_PACKAGE_SHARDS: ${name} must name a shardable non-Core test package`,
      );
    }
    minimums.set(name, count);
  }
  return minimums;
}

/**
 * Only a Vitest script forwards `--shard` to the runner. Appended arguments
 * land on the last command of an `&&` chain, so a `pnpm <script> &&` prefix
 * (Design's bridge codegen) still ends in Vitest.
 */
export function isShardableTestScript(script: string): boolean {
  return /^(?:pnpm [\w:-]+ && )?vitest(?:[ \t][^&|;#\r\n]*)?$/.test(script);
}

function discoverTestPackages(includeCommunityTemplates: boolean): Pkg[] {
  const out: Pkg[] = [];
  const dirs: string[] = [];
  const parents = includeCommunityTemplates
    ? [...PACKAGE_PARENTS, COMMUNITY_TEMPLATES_PARENT]
    : PACKAGE_PARENTS;
  for (const parent of parents) {
    const abs = path.join(ROOT, parent);
    if (!existsSync(abs)) continue;
    for (const entry of readdirSync(abs, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const dir = path.posix.join(parent, entry.name);
      dirs.push(dir);
      if (parent === "templates") {
        for (const nested of NESTED_TEMPLATE_DIRS) {
          if (existsSync(path.join(ROOT, dir, nested, "package.json"))) {
            dirs.push(path.posix.join(dir, nested));
          }
        }
      }
    }
  }
  const seen = new Set<string>();
  for (const dir of dirs) {
    const pjPath = path.join(ROOT, dir, "package.json");
    if (!existsSync(pjPath)) continue;
    const pj = JSON.parse(readFileSync(pjPath, "utf8"));
    if (!pj.name || !pj.scripts?.test) continue;
    if (seen.has(pj.name)) {
      throw new Error(`Duplicate workspace package name ${pj.name}`);
    }
    seen.add(pj.name);
    const shardable = isShardableTestScript(pj.scripts.test);
    out.push({ name: pj.name, dir, shardable });
  }
  return out;
}

function readTargetedFilters(): string[] | undefined {
  const raw = process.env.CI_WORKSPACE_FILTERS;
  if (raw === undefined) return undefined;
  if (raw.trim().length === 0) {
    throw new Error(
      "CI_WORKSPACE_FILTERS must be a non-empty JSON array of non-empty strings",
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    throw new Error(
      `CI_WORKSPACE_FILTERS must be valid JSON: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  if (
    !Array.isArray(parsed) ||
    parsed.length === 0 ||
    parsed.some((filter) => typeof filter !== "string" || filter.length === 0)
  ) {
    throw new Error(
      "CI_WORKSPACE_FILTERS must be a non-empty JSON array of non-empty strings",
    );
  }

  return parsed;
}

function resolveTestPackages(all: Pkg[], filters: string[] | undefined): Pkg[] {
  if (!filters) return all;

  const args = [
    "-r",
    "list",
    ...filters.flatMap((filter) => ["--filter", filter]),
    "--depth=-1",
    "--json",
  ];
  const pnpm = pnpmCommand(args);
  const output = execFileSync(pnpm.command, pnpm.args, {
    encoding: "utf8",
    shell: pnpm.shell,
  });

  let workspaces: unknown;
  try {
    workspaces = JSON.parse(output);
  } catch (error) {
    throw new Error(
      `pnpm list returned invalid JSON: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  if (!Array.isArray(workspaces)) {
    throw new Error("pnpm list did not return a workspace array");
  }

  const selectedNames = new Set(
    workspaces.map((workspace, index) => {
      const name =
        workspace && typeof workspace === "object"
          ? (workspace as PnpmWorkspace).name
          : undefined;
      if (typeof name !== "string" || name.length === 0) {
        throw new Error(
          `pnpm list returned an invalid workspace entry at index ${index}`,
        );
      }
      return name;
    }),
  );
  const packages = all.filter((pkg) => selectedNames.has(pkg.name));
  assertVisualTestPackages(filters, packages);
  return packages;
}

export function assertVisualTestPackages(
  filters: readonly string[],
  packages: readonly { name: string }[],
): void {
  for (const name of VISUAL_TEST_PACKAGES) {
    if (!filters.includes(name)) continue;
    if (!packages.some((pkg) => pkg.name === name)) {
      throw new Error(`Missing shared visual test package: ${name}`);
    }
  }
}

const MIN_TEST_WEIGHT = 0.1;
const CORE_DIR = "packages/core";
const PACKAGE_STARTUP_SECONDS = 10;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 1;
}

export function weighTests(
  dir: string,
  files: readonly string[],
  timings: TestTimings | null,
): TestFile[] {
  const fallback = timings ? median(fileSeconds(timings)) : 1;
  const weighed = files.map((file) => {
    const seconds = timings?.get(`${dir}/${file}`);
    return {
      file,
      weight: Math.max(MIN_TEST_WEIGHT, seconds ?? fallback),
      seconds: seconds ?? 0,
    };
  });
  const tests = dir === CORE_DIR ? mergeShadowedTests(weighed) : weighed;
  const ratio = timings ? wallRatio(dir, timings) : 1;
  return tests.map((test) => ({ ...test, weight: test.weight * ratio }));
}

function wallRatio(dir: string, timings: TestTimings): number {
  const own = timings.get(`${WALL_RATIO_PREFIX}${dir}`);
  if (own !== undefined && own > 0) return own;
  const known = [...timings]
    .filter(([name, ratio]) => name.startsWith(WALL_RATIO_PREFIX) && ratio > 0)
    .map(([, ratio]) => ratio);
  console.warn(
    `::warning::No usable wall/sum ratio for ${dir}; using the median of the others.`,
  );
  return known.length ? median(known) : 1;
}

function fileSeconds(timings: TestTimings): number[] {
  return [...timings]
    .filter(([name]) => !name.includes(":"))
    .map(([, seconds]) => seconds);
}

function mergeShadowedTests(tests: readonly TestFile[]): TestFile[] {
  const filter = (file: string) => file.replace(/^src\//u, "");
  const byLength = [...tests].sort((a, b) => a.file.length - b.file.length);
  const merged: TestFile[] = [];
  for (const test of byLength) {
    const owner = merged.find((kept) => test.file.includes(filter(kept.file)));
    if (owner) {
      owner.weight += test.weight;
      owner.seconds = Math.max(owner.seconds ?? 0, test.seconds ?? 0);
    } else merged.push({ ...test });
  }
  return merged;
}

function weighPackages(
  pkgs: readonly Pkg[],
  timings: TestTimings | null,
): WeightedPkg[] {
  return pkgs.map((pkg) => {
    const wall = timings?.get(WALL_PREFIX + pkg.dir);
    if (!pkg.shardable && wall !== undefined && wall > 0) {
      return { ...pkg, files: wall };
    }
    const tests = weighTests(pkg.dir, listTestFiles(pkg.dir), timings);
    return {
      startup: timings ? PACKAGE_STARTUP_SECONDS : 0,
      name: pkg.name,
      dir: pkg.dir,
      files: Math.max(
        1,
        tests.reduce((sum, test) => sum + test.weight, 0),
      ),
      shardable: pkg.shardable,
      tests,
    };
  });
}

export function requiresFullCoreFastTests(paths: readonly string[]): boolean {
  return paths.some((path) => {
    const normalized = normalizeChangedPath(path);
    if (CORE_FORCE_FULL_TEST_PATHS.has(normalized)) return true;
    // Core tests read bundled skills and instructions from disk, outside the
    // module graph `vitest --changed` follows.
    if (isInstructionPath(normalized)) return true;
    if (!normalized.startsWith("packages/core/") || isDocsPath(normalized)) {
      return false;
    }
    return (
      !/\.(?:[cm]?[jt]sx?)$/u.test(normalized) ||
      /\.d\.(?:[cm]?ts)$/u.test(normalized)
    );
  });
}

const CLI_ENTRY_CORE_SPECS = [
  "src/cli/create-tui.spec.ts",
  "src/cli/deploy-build.spec.ts",
  "src/cli/telemetry-routing.spec.ts",
  "src/cli/typecheck-ancestor.spec.ts",
  "src/cli/typecheck-command.spec.ts",
  "src/cli/typecheck-path-permissions.spec.ts",
] as const;

export function cliEntryCoreSpecs(paths: readonly string[]): readonly string[] {
  return paths.some((path) => {
    const normalized = normalizeChangedPath(path);
    return (
      /^packages\/core\/(?:src|bin)\/.+\.[cm]?[jt]sx?$/u.test(normalized) &&
      !TEST_FILE_RE.test(normalized)
    );
  })
    ? CLI_ENTRY_CORE_SPECS
    : [];
}

// These specs build every app's MCP catalog by running each template's real
// agent-chat plugin, which reaches template code, framework tools, and tools
// that workspace packages register through dynamic imports `vitest --changed`
// cannot follow. Unknown packages must still select every app. Only the docs
// site and standalone mod CLIs sit outside the catalog dependency graph.
const CATALOG_CONTRACT_CORE_SPECS = [
  "src/action-conformance-inventory.spec.ts",
  "src/mcp/advertised-tool-annotations.spec.ts",
  "src/mcp/mcp-read-app-views.spec.ts",
  "src/mcp/instructions-name-advertised-tools.spec.ts",
  "src/mcp/hidden-inline-apps.spec.ts",
] as const;

const HIDDEN_INLINE_APP_SLUGS = new Set([
  "analytics",
  "calendar",
  "content",
  "design",
  "mail",
  "slides",
]);

const NON_CODE_ASSET_RE =
  /\.(?:css|scss|sass|less|png|jpe?g|gif|webp|avif|ico|svg|woff2?|ttf|otf|eot|mp3|mp4|wav|webm|mov)$/iu;

export function catalogContractPlan(
  paths: readonly string[],
  repositoryRoot = ROOT,
): { apps: string; specs: readonly string[] } {
  const templateSlugs = new Set<string>();
  for (const rawPath of paths) {
    const normalized = normalizeChangedPath(rawPath);
    if (
      /^packages\/(?:docs|mods|an-mod)\//u.test(normalized) ||
      isStandaloneE2eRunner(normalized, repositoryRoot) ||
      isDocsPath(normalized) ||
      TEST_FILE_RE.test(normalized) ||
      /\.d\.[cm]?ts$/u.test(normalized) ||
      NON_CODE_ASSET_RE.test(normalized)
    ) {
      continue;
    }
    const match = /^templates\/([^/]+)\//u.exec(normalized);
    if (match?.[1]) {
      templateSlugs.add(match[1]);
    } else if (/^(?:templates|packages)\//u.test(normalized)) {
      return { apps: "", specs: CATALOG_CONTRACT_CORE_SPECS };
    }
  }
  if (!templateSlugs.size) return { apps: "", specs: [] };
  const slugs = [...templateSlugs].sort();
  return {
    apps: slugs.join(","),
    specs: slugs.some((slug) => HIDDEN_INLINE_APP_SLUGS.has(slug))
      ? CATALOG_CONTRACT_CORE_SPECS
      : CATALOG_CONTRACT_CORE_SPECS.filter(
          (spec) => spec !== "src/mcp/hidden-inline-apps.spec.ts",
        ),
  };
}

// The tool-search benchmark ranks requests against templates' action
// registries, which it imports through a generated file `vitest --changed`
// cannot see. Core changes reach it through the import graph; a template
// action (its name, description, schema, or search hints) needs this, and so
// does a `shared/` module, where actions keep schemas they share with the UI.
const TOOL_SEARCH_BENCHMARK_CORE_SPEC =
  "src/agent/tool-search.benchmark.spec.ts";

export function toolSearchBenchmarkCoreSpecs(
  paths: readonly string[],
): readonly string[] {
  return paths.some((path) => {
    const normalized = normalizeChangedPath(path);
    return (
      /^templates\/[^/]+\/(?:actions|shared)\/.+\.tsx?$/u.test(normalized) &&
      !TEST_FILE_RE.test(normalized) &&
      !/\.d\.[cm]?ts$/u.test(normalized)
    );
  })
    ? [TOOL_SEARCH_BENCHMARK_CORE_SPEC]
    : [];
}

function listCoreSrcTests(coreDir: string): string[] {
  return listTestFiles(coreDir).filter((file) => file.startsWith("src/"));
}

function readCoreFastTestFiles(since?: string): string[] {
  // pnpm writes workspace engine warnings to stdout before Vitest’s JSON on Node 22.
  const args = [
    "--loglevel=error",
    "--filter",
    CORE,
    "exec",
    "vitest",
    "list",
    "--dir",
    "src",
  ];
  if (since) args.push("--changed", since);
  args.push("--filesOnly", "--json", "--passWithNoTests");
  for (const exclude of FAST_TEST_EXCLUDES) {
    args.push("--exclude", exclude);
  }

  const pnpm = pnpmCommand(args);
  const output = execFileSync(pnpm.command, pnpm.args, {
    cwd: ROOT,
    encoding: "utf8",
    shell: pnpm.shell,
    // CI's blobless checkout cannot fetch the blobs that vitest --changed's rename detection reads.
    env: {
      ...process.env,
      GIT_CONFIG_COUNT: "1",
      GIT_CONFIG_KEY_0: "diff.renames",
      GIT_CONFIG_VALUE_0: "false",
    },
  });
  let result: unknown;
  try {
    result = JSON.parse(output);
  } catch (error) {
    throw new Error(
      `Vitest returned invalid JSON: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  if (!Array.isArray(result)) {
    throw new Error("Vitest did not return a test-file array");
  }

  return [
    ...new Set(
      result.map((entry, index) => {
        const file =
          entry && typeof entry === "object"
            ? (entry as { file?: unknown }).file
            : undefined;
        if (typeof file !== "string" || file.length === 0) {
          throw new Error(
            `Vitest returned an invalid test-file entry at index ${index}`,
          );
        }
        const coreRoot = path.join(ROOT, "packages/core");
        const absolute = path.isAbsolute(file)
          ? file
          : path.resolve(coreRoot, file);
        const relative = path.relative(coreRoot, absolute);
        if (!relative.startsWith(`src${path.sep}`)) {
          throw new Error(
            `Vitest returned a test file outside Core src: ${file}`,
          );
        }
        return relative.split(path.sep).join(path.posix.sep);
      }),
    ),
  ];
}

export function readChangedPaths(
  baseSha: string,
  cwd = process.cwd(),
): string[] {
  const output = execFileSync(
    "git",
    ["diff", "--name-only", "--find-renames=100%", "-z", `${baseSha}...HEAD`],
    { encoding: "utf8", cwd, maxBuffer: GIT_DIFF_MAX_BUFFER },
  );
  return output.split("\0").filter(Boolean);
}

export function listTestFiles(dir: string): string[] {
  const found: string[] = [];
  const base = path.join(ROOT, dir);
  const stack = [base];
  while (stack.length > 0) {
    const cur = stack.pop()!;
    let entries: Dirent[];
    try {
      entries = readdirSync(cur, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) stack.push(path.join(cur, entry.name));
      } else if (
        entry.isFile() &&
        TEST_FILE_RE.test(entry.name) &&
        !SLOW_FILE_RE.test(entry.name)
      ) {
        found.push(
          path
            .relative(base, path.join(cur, entry.name))
            .split(path.sep)
            .join("/"),
        );
      }
    }
  }
  return found.sort();
}

interface PackageShard {
  name: string;
  shard: string;
  tests?: string[];
}

interface Lane {
  lane: string;
  filters: string;
  packages: string[];
  packageShards: PackageShard[];
  files: number;
  coreShard: string;
  coreFiles?: string[];
  coreMode: "changed" | "full" | "";
}

function splitWeight(total: number, index: number, count: number): number {
  const remainder = total % count;
  return Math.floor(total / count) + (index < remainder ? 1 : 0);
}
function packTests(tests: readonly TestFile[], count: number): TestFile[][] {
  const bins: TestFile[][] = Array.from({ length: count }, () => []);
  const loads = new Array<number>(count).fill(0);
  const ordered = [...tests].sort(
    (a, b) => b.weight - a.weight || a.file.localeCompare(b.file),
  );
  for (const test of ordered) {
    const lightest = loads.indexOf(Math.min(...loads));
    bins[lightest].push(test);
    loads[lightest] += test.weight;
  }
  return bins;
}

interface Shard {
  weight: number;
  files?: string[];
}

// Vitest parallelizes files within a shard, but no worker can split one file.
// Apply the floor after packing so short files can still run beside a long one.
function shardWeight(tests: readonly TestFile[], weight: number): number {
  return tests.reduce(
    (longest, test) => Math.max(longest, test.seconds ?? 0),
    weight,
  );
}

function shardsOf(
  total: number,
  tests: readonly TestFile[] | undefined,
  count: number,
): Shard[] {
  if (!tests) {
    return Array.from({ length: count }, (_, index) => ({
      weight: splitWeight(total, index, count),
    }));
  }
  return packTests(tests, count).map((bin) => ({
    weight: shardWeight(bin, sumWeights(bin)),
    files: bin.map((test) => test.file).sort(),
  }));
}

/**
 * Split each shardable package heavier than a fair lane share into Vitest
 * shards, so one large template no longer sets the floor for every lane.
 */
function splitLargePackages(
  pkgs: readonly WeightedPkg[],
  laneCount: number,
  coreFiles: number,
  minimums?: ReadonlyMap<string, number>,
): LaneItem[] {
  const total = coreFiles + pkgs.reduce((sum, pkg) => sum + pkg.files, 0);
  const fairShare = Math.max(1, Math.ceil(total / laneCount));
  return pkgs.flatMap((pkg) => {
    const minimum = minimums?.get(pkg.name) ?? 1;
    const cap = Math.min(laneCount, pkg.tests?.length ?? pkg.files);
    if (minimum > 1 && (!pkg.shardable || cap < minimum)) {
      throw new Error(
        `CI_MIN_PACKAGE_SHARDS: ${pkg.name} cannot support ${minimum} shards`,
      );
    }
    // On small PRs the fair share can be shorter than one Vitest startup.
    // Only timed packages have a startup cost; counts stay in file units.
    const startup = pkg.startup ?? 0;
    const targetWeight = Math.max(fairShare * MAX_PIECE_OF_LANE, 3 * startup);
    const count = pkg.shardable
      ? Math.min(cap, Math.max(minimum, Math.ceil(pkg.files / targetWeight)))
      : 1;
    if (count < 2) {
      const weight = pkg.tests ? shardWeight(pkg.tests, pkg.files) : pkg.files;
      return [{ name: pkg.name, files: weight + startup }];
    }
    return shardsOf(pkg.files, pkg.dir ? pkg.tests : undefined, count).map(
      (shard, index) => ({
        name: pkg.name,
        files: shard.weight + startup,
        shard: `${index + 1}/${count}`,
        ...(shard.files && {
          tests: shard.files.map((file) => `${pkg.dir}/${file}`),
        }),
      }),
    );
  });
}

/**
 * Balance packages across lanes by test file count, with core Vitest-sharded
 * across them. An unshardable package can't be split, so the heaviest items
 * may each take a lane of their own while core shards across the rest; the
 * plan with the smallest largest lane wins. Stacking a core shard on top of
 * Design made one lane outrun the job timeout while the others finished early.
 */
export function partitionWeighted(
  pkgs: readonly WeightedPkg[],
  laneCount: number,
  coreFiles: number | null,
  minimums?: ReadonlyMap<string, number>,
  coreTests?: readonly TestFile[],
): Lane[] {
  const coreWeight = coreTests ? sumWeights(coreTests) : coreFiles;
  const sorted = splitLargePackages(
    pkgs,
    laneCount,
    coreWeight ?? 0,
    minimums,
  ).sort((a, b) => b.files - a.files);
  const maxSolo =
    coreFiles === null ? 0 : Math.min(laneCount - 1, sorted.length);
  let best: LaneBin[] | null = null;
  for (let solo = 0; solo <= maxSolo; solo++) {
    const bins = planBins(
      sorted,
      laneCount,
      coreWeight,
      solo,
      minimums,
      coreTests,
    );
    if (!meetsPackageShardMinimums(bins, minimums)) continue;
    if (!best || largestBin(bins) < largestBin(best)) best = bins;
  }
  return toLanes(best!, "full");
}

export function partitionTargetedWeighted(
  pkgs: readonly WeightedPkg[],
  laneCount: number,
  coreFiles: number,
  coreMode: "changed" | "full",
  coreTestFiles: readonly string[] = [],
  minimums?: ReadonlyMap<string, number>,
  coreTests?: readonly TestFile[],
): Lane[] {
  if (coreMode === "changed" && coreFiles !== coreTestFiles.length) {
    throw new Error("Changed core test count does not match its file list");
  }
  if (coreFiles === 0)
    return partitionWeighted(pkgs, laneCount, null, minimums);

  const coreWeight = coreTests ? sumWeights(coreTests) : coreFiles;
  const sorted = splitLargePackages(pkgs, laneCount, coreWeight, minimums).sort(
    (a, b) => b.files - a.files,
  );
  // A handful of catalog suites can outweigh hundreds of ordinary files.
  // Splitting below the longest indivisible file can't shorten the run.
  const target = Math.max(
    3 * PACKAGE_STARTUP_SECONDS,
    ...(coreTests ?? []).map((test) => test.weight),
  );
  const coreShardCount = Math.min(
    laneCount,
    coreTests?.length ?? coreFiles,
    coreMode === "changed"
      ? Math.max(Math.ceil(coreFiles / 20), Math.round(coreWeight / target))
      : coreFiles,
  );
  // Keep a split suite off busy Core lanes when the runner budget allows it.
  const count = Math.min(
    laneCount,
    sorted.some((item) => item.shard)
      ? coreShardCount + sorted.length
      : Math.max(coreShardCount, sorted.length),
  );
  const coreShards = shardsOf(coreWeight, coreTests, coreShardCount);
  const bins: LaneBin[] = Array.from({ length: count }, (_, index) => ({
    items: [],
    files: coreShards[index]?.weight ?? 0,
    coreShard: index < coreShardCount ? `${index + 1}/${coreShardCount}` : "",
    ...(coreShards[index]?.files && { coreFiles: coreShards[index].files }),
  }));

  for (const item of sorted) assignLightest(bins, item, minimums);

  return toLanes(bins, coreMode);
}

interface LaneBin {
  items: LaneItem[];
  files: number;
  coreShard: string;
  coreFiles?: string[];
}

function sumWeights(tests: readonly TestFile[]): number {
  return tests.reduce((sum, test) => sum + test.weight, 0);
}

function assignLightest(
  bins: LaneBin[],
  item: LaneItem,
  minimums?: ReadonlyMap<string, number>,
): void {
  const distinct =
    item.shard && minimums?.has(item.name)
      ? bins.filter((bin) =>
          bin.items.every((placed) => placed.name !== item.name),
        )
      : bins;
  const lightest = (distinct.length ? distinct : bins).reduce((best, bin) =>
    bin.files < best.files ? bin : best,
  );
  lightest.items.push(item);
  lightest.files += item.files;
}

function meetsPackageShardMinimums(
  bins: LaneBin[],
  minimums?: ReadonlyMap<string, number>,
): boolean {
  for (const [name, minimum] of minimums ?? []) {
    const lanes = bins.filter((bin) =>
      bin.items.some((item) => item.name === name && item.shard),
    ).length;
    if (lanes > 0 && lanes < minimum) return false;
  }
  return true;
}

function largestBin(bins: LaneBin[]): number {
  return Math.max(...bins.map((bin) => bin.files));
}

function planBins(
  sorted: readonly LaneItem[],
  laneCount: number,
  coreFiles: number | null,
  soloCount: number,
  minimums?: ReadonlyMap<string, number>,
  coreTests?: readonly TestFile[],
): LaneBin[] {
  const shared = sorted.slice(soloCount);
  const n =
    coreFiles !== null
      ? laneCount - soloCount
      : Math.max(1, Math.min(laneCount, shared.length));
  const coreShards =
    coreFiles !== null
      ? shardsOf(coreFiles, coreTests, Math.min(n, coreTests?.length ?? n))
      : [];
  const sharedBins: LaneBin[] = Array.from({ length: n }, (_, index) => ({
    items: [],
    files: coreShards[index]?.weight ?? 0,
    coreShard: coreShards[index] ? `${index + 1}/${coreShards.length}` : "",
    ...(coreShards[index]?.files && { coreFiles: coreShards[index].files }),
  }));
  for (const item of shared) {
    sharedBins.sort((a, b) => a.files - b.files);
    assignLightest(sharedBins, item, minimums);
  }
  return [
    ...sorted
      .slice(0, soloCount)
      .map((item) => ({ items: [item], files: item.files, coreShard: "" })),
    ...sharedBins,
  ];
}

function toLanes(bins: LaneBin[], coreMode: "changed" | "full"): Lane[] {
  return bins
    .filter((b) => b.items.length > 0 || b.coreShard !== "")
    .sort((a, b) => b.files - a.files)
    .map((b, i) => {
      const packages = b.items
        .filter((item) => !item.shard)
        .map((item) => item.name);
      return {
        lane: `lane-${i + 1}`,
        filters: packages.map((p) => `--filter ${p}`).join(" "),
        packages,
        packageShards: b.items.flatMap((item) =>
          item.shard
            ? [
                {
                  name: item.name,
                  shard: item.shard,
                  ...(item.tests && { tests: item.tests }),
                },
              ]
            : [],
        ),
        files: Math.round(b.files * 10) / 10,
        coreShard: b.coreShard,
        ...(b.coreFiles && { coreFiles: b.coreFiles }),
        coreMode: b.coreShard ? coreMode : "",
      };
    });
}

const BROWSER_IMPORT_RE =
  /^\s*import\s+(?!type\s)[^;]*?from\s*["'][^"']*(?:playwright|chromium)|(?:require\w*|\w+Require|import)(?:\.resolve)?\s*\(\s*["'][^"']*(?:playwright|chromium)/m;

function packageTestFiles(dir: string, tests?: string[]): string[] {
  return (tests ?? listTestFiles(dir)).map((file) =>
    path.join(ROOT, dir, file),
  );
}

export function laneNeedsBrowser(
  lane: Pick<Lane, "lane" | "packages" | "packageShards" | "coreFiles">,
  dirs: ReadonlyMap<string, string>,
): boolean {
  const dirOf = (name: string): string => {
    const dir = dirs.get(name);
    if (!dir) throw new Error(`${lane.lane} names unknown package ${name}`);
    return dir;
  };
  const files = [
    ...(lane.coreFiles ? packageTestFiles(dirOf(CORE), lane.coreFiles) : []),
    ...lane.packages.flatMap((name) => packageTestFiles(dirOf(name))),
    ...lane.packageShards.flatMap((shard) =>
      shard.tests
        ? shard.tests.map((file) => path.join(ROOT, file))
        : packageTestFiles(dirOf(shard.name)),
    ),
  ];
  return files.some((file) =>
    BROWSER_IMPORT_RE.test(readFileSync(file, "utf8")),
  );
}

function isCompleteShardSet(shards: readonly string[]): boolean {
  const count = Number(shards[0]?.split("/")[1] ?? 0);
  return (
    count > 0 &&
    shards.length === count &&
    Array.from({ length: count }, (_, index) => `${index + 1}/${count}`).every(
      (shard) => shards.includes(shard),
    )
  );
}

export function assertFullCoverage(
  lanes: Lane[],
  expected: ReadonlyArray<{ name: string }>,
  core?: unknown,
  minimums?: ReadonlyMap<string, number>,
): void {
  const covered = new Set<string>();
  const packageShards = new Map<string, string[]>();
  for (const lane of lanes) {
    for (const name of lane.packages) {
      if (covered.has(name)) {
        throw new Error(`Package ${name} assigned to more than one lane`);
      }
      covered.add(name);
    }
    for (const { name, shard } of lane.packageShards) {
      packageShards.set(name, [...(packageShards.get(name) ?? []), shard]);
    }
  }
  for (const [name, shards] of packageShards) {
    if (covered.has(name) || !isCompleteShardSet(shards)) {
      throw new Error(`Package ${name} test shards are missing or duplicated`);
    }
    covered.add(name);
  }
  const missing = expected
    .filter((p) => !covered.has(p.name))
    .map((p) => p.name);
  if (missing.length > 0) {
    throw new Error(`Packages missing from all lanes: ${missing.join(", ")}`);
  }
  for (const [name, minimum] of minimums ?? []) {
    if (!covered.has(name)) continue;
    const distinctLanes = lanes.filter((lane) =>
      lane.packageShards.some((shard) => shard.name === name),
    ).length;
    if (distinctLanes < minimum) {
      throw new Error(
        `CI_MIN_PACKAGE_SHARDS: ${name} must run on at least ${minimum} distinct lanes`,
      );
    }
  }

  if (
    core &&
    !isCompleteShardSet(lanes.map((lane) => lane.coreShard).filter(Boolean))
  ) {
    throw new Error("Core test shards are missing or duplicated");
  }
}

function emit(key: string, value: string): void {
  const out = process.env.GITHUB_OUTPUT;
  if (out) appendFileSync(out, `${key}=${value}\n`);
  else process.stdout.write(`${key}=${value}\n`);
}

function summarize(
  lanes: Lane[],
  coreFiles: number,
  coreMode: Lane["coreMode"],
): void {
  const targeted = process.env.CI_WORKSPACE_FILTERS !== undefined;
  const coreShards = lanes.filter((lane) => lane.coreShard).length;
  const lines = [
    `## Fast tests — ${targeted ? "targeted" : "full suite"}, sharded`,
    "",
    targeted && lanes.length === 0
      ? "No affected workspace has a test script; targeted fast tests are skipped."
      : targeted && coreFiles > 0
        ? `Every affected test package runs exactly once across ${lanes.length} balanced lanes; ${CORE} has ${coreFiles} ${coreMode === "changed" ? "changed" : "full-suite"} fast-test files across ${coreShards} Vitest shards.`
        : targeted
          ? `Every affected test package runs exactly once across ${lanes.length} balanced lanes.`
          : `Every test package runs. \`${CORE}\` is split across ${coreShards} Vitest shards (${coreFiles} files); the rest share those balanced lanes.`,
    "",
    "| lane | weight | packages |",
    "| --- | ---: | --- |",
    ...lanes.map(
      (l) =>
        `| ${l.lane} | ${l.files} | ${[
          l.coreShard ? `${CORE} (${l.coreShard})` : "",
          ...l.packageShards.map(({ name, shard }) => `${name} (${shard})`),
          ...l.packages,
        ]
          .filter(Boolean)
          .join(", ")} |`,
    ),
  ];
  const md = lines.join("\n");
  const file = process.env.GITHUB_STEP_SUMMARY;
  if (file) appendFileSync(file, md + "\n");
  console.error(md);
}

async function main(): Promise<void> {
  const filters = readTargetedFilters();
  const targeted = filters !== undefined;
  const baseSha = process.env.CI_BASE_SHA;
  if (targeted && !baseSha)
    throw new Error("CI_BASE_SHA is required when targeted tests are planned");
  let visual: string[] | undefined;
  if (filters && baseSha && process.argv.includes("--verify-visual=true")) {
    const { verifiedVisualFilters } = await import("./ci-visual-tests.ts");
    visual = verifiedVisualFilters(baseSha, "HEAD", filters);
  }
  const includesDesign = visual?.includes("...{templates/design}");
  const laneCount = visual ? Math.min(LANES, includesDesign ? 6 : 3) : LANES;
  const all = discoverTestPackages(targeted);
  const minimums = readPackageShardMinimums(
    process.env.CI_MIN_PACKAGE_SHARDS,
    all,
    laneCount,
  );
  const selected = resolveTestPackages(all, visual ?? filters);
  if (includesDesign && !selected.some((pkg) => pkg.name === "design"))
    throw new Error("Missing Design consumer suite");
  const core = all.find((p) => p.name === CORE);
  const rest = selected.filter((p) => p.name !== CORE);
  const timings = loadTimings(process.env.CI_TEST_TIMINGS);

  let coreFiles = 0;
  let coreTestFiles: string[] = [];
  let coreMode: Lane["coreMode"] = "";
  let catalogContractApps = "";
  let lanes: Lane[];
  if (targeted && baseSha) {
    const changedPaths = readChangedPaths(baseSha);
    const fullCore = requiresFullCoreFastTests(changedPaths);
    coreMode = fullCore ? "full" : "changed";
    const catalog = fullCore ? undefined : catalogContractPlan(changedPaths);
    catalogContractApps = catalog?.apps ?? "";
    coreTestFiles = [
      ...new Set([
        ...readCoreFastTestFiles(fullCore ? undefined : baseSha),
        ...(catalog?.specs ?? []),
        ...(fullCore ? [] : toolSearchBenchmarkCoreSpecs(changedPaths)),
        ...(fullCore ? [] : cliEntryCoreSpecs(changedPaths)),
      ]),
    ];
    if (filters.includes(CORE_SPEC_FILTER)) {
      if (!core || !selected.includes(core) || !changedPaths.length) {
        throw new Error(
          "Core spec plan requires a Core workspace and a nonempty diff",
        );
      }
      const collected = new Set(
        coreTestFiles.map((file) => `${CORE_DIR}/${file}`),
      );
      const missing = changedPaths.filter((file) => !collected.has(file));
      if (missing.length) {
        throw new Error(`Missing changed Core specs: ${missing.join(", ")}`);
      }
    }
    coreFiles = coreTestFiles.length;
    lanes = partitionTargetedWeighted(
      weighPackages(rest, timings),
      laneCount,
      coreFiles,
      coreMode,
      fullCore ? [] : coreTestFiles,
      minimums,
      core && weighTests(core.dir, coreTestFiles, timings),
    );
  } else {
    coreTestFiles = core ? listCoreSrcTests(core.dir) : [];
    coreFiles = coreTestFiles.length;
    coreMode = core ? "full" : "";
    lanes = partitionWeighted(
      weighPackages(rest, timings),
      LANES,
      core ? Math.max(1, coreFiles) : null,
      minimums,
      core ? weighTests(core.dir, coreTestFiles, timings) : undefined,
    );
  }
  assertFullCoverage(
    lanes,
    rest,
    core && coreFiles > 0 ? core : null,
    minimums,
  );

  emit(
    "visual_consumers",
    visual ? (includesDesign ? "content-slides" : "design-content-slides") : "",
  );
  const dirs = new Map(all.map((pkg) => [pkg.name, pkg.dir]));
  emit(
    "matrix",
    JSON.stringify({
      include: lanes.map((lane) => ({
        ...lane,
        browser: laneNeedsBrowser(lane, dirs),
      })),
    }),
  );
  emit("has_tests", String(lanes.length > 0));
  emit("catalog_contract_apps", catalogContractApps);
  summarize(lanes, coreFiles, coreMode);
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  await main();
}
