#!/usr/bin/env node
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { Reporter, TestModule } from "vitest/node";

export const WALL_RATIO_PREFIX = "wall-ratio:";
export const WALL_PREFIX = "wall:";
const SUM_PREFIX = "sum:";

export type TestTimings = ReadonlyMap<string, number>;

const REPORT_DIR = ".tmp/vitest-timings";

// Vitest's JSON reporter times only the span between individual assertions.
// Module diagnostics also cover imports, environments and beforeAll/afterAll.
export default class TestTimingsReporter implements Reporter {
  private start = 0;

  onTestRunStart() {
    this.start = performance.now();
  }

  onTestRunEnd(files: readonly TestModule[]) {
    const wall = (performance.now() - this.start) / 1000;
    const root = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      "..",
    );
    const dir = path.relative(root, process.cwd()).split(path.sep).join("/");
    const timings: Record<string, number> = {};
    let sum = 0;
    for (const file of files) {
      const {
        duration,
        collectDuration,
        setupDuration,
        prepareDuration,
        environmentSetupDuration,
      } = file.diagnostic();
      const seconds =
        (duration +
          collectDuration +
          setupDuration +
          prepareDuration +
          environmentSetupDuration) /
        1000;
      const name = path.relative(root, file.moduleId).split(path.sep).join("/");
      timings[name] = (timings[name] ?? 0) + seconds;
      sum += seconds;
    }
    if (!sum) return;
    timings[WALL_PREFIX + dir] = wall;
    timings[SUM_PREFIX + dir] = sum;
    const out = path.join(root, REPORT_DIR);
    mkdirSync(out, { recursive: true });
    writeFileSync(
      path.join(out, `${process.pid}.json`),
      JSON.stringify(timings),
    );
  }
}

export function collectTimings(root: string): Record<string, number> {
  const reports = path.join(root, REPORT_DIR);
  const merged = mergeTimingFiles(
    existsSync(reports)
      ? readdirSync(reports)
          .filter((name) => name.endsWith(".json"))
          .map((name) => path.join(reports, name))
      : [],
  );
  const summary = path.join(root, "pnpm-exec-summary.json");
  if (existsSync(summary)) {
    const { executionStatus } = JSON.parse(readFileSync(summary, "utf8")) as {
      executionStatus: Record<string, { status: string; duration: number }>;
    };
    for (const [cwd, { status, duration }] of Object.entries(executionStatus)) {
      const dir = path.relative(root, cwd).split(path.sep).join("/");
      if (status !== "passed" || merged.has(WALL_PREFIX + dir)) continue;
      if (!Number.isFinite(duration) || duration < 0)
        throw new Error(`Invalid pnpm duration for ${dir}`);
      merged.set(WALL_PREFIX + dir, duration / 1000);
    }
  }
  return Object.fromEntries(merged);
}

export function mergeTimingFiles(
  files: readonly string[],
): Map<string, number> {
  const merged = new Map<string, number>();
  for (const file of files) {
    const parsed = JSON.parse(readFileSync(file, "utf8")) as Record<
      string,
      unknown
    >;
    for (const [name, seconds] of Object.entries(parsed)) {
      if (typeof seconds !== "number" || !Number.isFinite(seconds)) {
        console.warn(
          `::warning::${file}: skipping ${name}, not a number of seconds.`,
        );
        continue;
      }
      if (name.startsWith(WALL_RATIO_PREFIX)) continue;
      const additive =
        name.startsWith(WALL_PREFIX) || name.startsWith(SUM_PREFIX);
      merged.set(name, additive ? (merged.get(name) ?? 0) + seconds : seconds);
    }
  }
  for (const [name, wall] of [...merged]) {
    if (!name.startsWith(WALL_PREFIX)) continue;
    const dir = name.slice(WALL_PREFIX.length);
    const sum = merged.get(`${SUM_PREFIX}${dir}`);
    if (sum) merged.set(`${WALL_RATIO_PREFIX}${dir}`, wall / sum);
  }
  return merged;
}

export function loadTimings(file: string | undefined): TestTimings | null {
  if (!file) return null;
  if (!existsSync(file)) {
    console.warn(
      `::warning::No test timings at ${file}; balancing lanes by file count.`,
    );
    return null;
  }
  try {
    const timings = mergeTimingFiles([file]);
    if (timings.size === 0) throw new Error("no entries");
    return timings;
  } catch (error) {
    console.warn(
      `::warning::Test timings at ${file} are unreadable (${error instanceof Error ? error.message : String(error)}); balancing lanes by file count.`,
    );
    return null;
  }
}

function main(): void {
  const [command, input, output] = process.argv.slice(2);
  if ((command !== "collect" && command !== "merge") || !input || !output) {
    throw new Error(
      "usage: ci-test-timings.ts collect <repo-root> <out.json> | merge <dir-of-json> <out.json>",
    );
  }
  const timings =
    command === "collect"
      ? collectTimings(path.resolve(input))
      : Object.fromEntries(
          mergeTimingFiles(
            readdirSync(input, { recursive: true, encoding: "utf8" })
              .filter((name) => name.endsWith(".json"))
              .map((name) => path.join(input, name)),
          ),
        );
  if (command === "merge" && Object.keys(timings).length === 0) {
    throw new Error(`No test timings found under ${input}`);
  }
  mkdirSync(path.dirname(path.resolve(output)), { recursive: true });
  writeFileSync(output, JSON.stringify(timings));
  console.error(`Wrote ${Object.keys(timings).length} timings to ${output}`);
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main();
}
