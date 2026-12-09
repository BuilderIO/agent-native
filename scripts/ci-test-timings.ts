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

export const WALL_RATIO_PREFIX = "wall-ratio:";
const WALL_PREFIX = "wall:";
const SUM_PREFIX = "sum:";

export type TestTimings = ReadonlyMap<string, number>;

interface VitestJsonReport {
  testResults?: { name?: unknown; startTime?: unknown; endTime?: unknown }[];
}

export function timingsFromReport(
  report: unknown,
  root: string,
): Map<string, number> {
  const results = (report as VitestJsonReport).testResults;
  if (!Array.isArray(results)) {
    throw new Error("Vitest JSON report has no testResults array");
  }
  const out = new Map<string, number>();
  for (const result of results) {
    const { name, startTime, endTime } = result;
    if (typeof name !== "string") {
      throw new Error("Vitest JSON report has an entry without a file name");
    }
    if (
      !Number.isFinite(startTime) ||
      !Number.isFinite(endTime) ||
      (endTime as number) < (startTime as number)
    ) {
      console.warn(`::warning::Skipping ${name}: no usable duration.`);
      continue;
    }
    const file = path.relative(root, name).split(path.sep).join(path.posix.sep);
    out.set(file, ((endTime as number) - (startTime as number)) / 1000);
  }
  return out;
}

export function wallSeconds(report: unknown): number | null {
  const results = (report as VitestJsonReport).testResults ?? [];
  const starts = results
    .map((r) => r.startTime)
    .filter(Number.isFinite) as number[];
  const ends = results
    .map((r) => r.endTime)
    .filter(Number.isFinite) as number[];
  if (starts.length === 0 || ends.length === 0) return null;
  return (Math.max(...ends) - Math.min(...starts)) / 1000;
}

function findReports(dir: string, found: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) findReports(full, found);
    else if (/^vitest-timings.*\.json$/.test(entry.name)) found.push(full);
  }
  return found;
}

export function collectTimings(root: string): Record<string, number> {
  const merged = new Map<string, number>();
  const totals = new Map<string, { wall: number; sum: number }>();
  for (const report of findReports(root)) {
    const json = JSON.parse(readFileSync(report, "utf8"));
    const parsed = timingsFromReport(json, root);
    for (const [file, seconds] of parsed) merged.set(file, seconds);
    const wall = wallSeconds(json);
    const sum = [...parsed.values()].reduce((a, b) => a + b, 0);
    if (wall === null || sum <= 0) continue;
    const dir = path
      .relative(root, path.dirname(report))
      .split(path.sep)
      .join("/");
    const total = totals.get(dir) ?? { wall: 0, sum: 0 };
    totals.set(dir, { wall: total.wall + wall, sum: total.sum + sum });
  }
  for (const [dir, { wall, sum }] of totals) {
    merged.set(`${WALL_PREFIX}${dir}`, wall);
    merged.set(`${SUM_PREFIX}${dir}`, sum);
  }
  return Object.fromEntries(merged);
}

export function mergeTimingFiles(files: readonly string[]): TestTimings {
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
