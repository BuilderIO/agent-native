import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

type ListedSpec = {
  title: string;
  tests?: { projectName?: string }[];
};

type ListedSuite = {
  title: string;
  file?: string;
  specs?: ListedSpec[];
  suites?: ListedSuite[];
};

type ListReport = {
  suites?: ListedSuite[];
  errors?: { message?: string }[];
};

type Shard = { current: number; total: number };

type RecordedDurations = Readonly<Partial<Record<string, number>>>;

export class ShardPlanError extends Error {}

export function parseShard(value: string): Shard {
  const match = /^(\d+)\/(\d+)$/u.exec(value);
  const current = Number(match?.[1]);
  const total = Number(match?.[2]);
  if (!match || current < 1 || total < 1 || current > total) {
    throw new ShardPlanError(`Invalid --shard value: ${value}`);
  }
  return { current, total };
}

export function listedTestDescriptions(report: ListReport): string[] {
  if (report.errors?.length) {
    throw new ShardPlanError(
      `Playwright reported list errors: ${report.errors
        .map((error) => error.message ?? "unknown error")
        .join("; ")}`,
    );
  }
  const descriptions: string[] = [];
  const visit = (suite: ListedSuite, file: string, titles: string[]) => {
    for (const spec of suite.specs ?? []) {
      for (const listed of spec.tests ?? []) {
        const project = listed.projectName ? [`[${listed.projectName}]`] : [];
        descriptions.push(
          [...project, file, ...titles, spec.title].join(" › "),
        );
      }
    }
    for (const child of suite.suites ?? []) {
      visit(child, file, [...titles, child.title]);
    }
  };
  for (const fileSuite of report.suites ?? []) {
    visit(fileSuite, fileSuite.file ?? fileSuite.title, []);
  }
  return descriptions;
}

function durationKey(description: string): string {
  return description.replace(/^\[[^\]]*\] › /u, "");
}

export function estimatedDurations(
  descriptions: readonly string[],
  known: RecordedDurations,
): number[] {
  const values = Object.values(known)
    .filter((value): value is number => value !== undefined && value > 0)
    .sort((a, b) => a - b);
  const fallback = values.length ? values[values.length >> 1] : 1;
  return descriptions.map((description) => {
    const value = known[durationKey(description)];
    return value !== undefined && value > 0 ? value : fallback;
  });
}

export function balancedContiguousShard(
  descriptions: readonly string[],
  durations: readonly number[],
  shard: Shard,
): string[] {
  if (durations.length !== descriptions.length) {
    throw new ShardPlanError("Every listed test needs a duration estimate.");
  }
  const prefix: number[] = [0];
  let total = 0;
  for (const duration of durations) {
    total += duration;
    prefix.push(total);
  }
  const cutAt = (k: number): number => {
    if (k <= 0) return 0;
    if (k >= shard.total) return descriptions.length;
    const target = (total * k) / shard.total;
    let cut = 0;
    while (
      cut < descriptions.length &&
      Math.abs((prefix[cut + 1] ?? total) - target) <=
        Math.abs((prefix[cut] ?? total) - target)
    ) {
      cut++;
    }
    return cut;
  };
  return descriptions.slice(cutAt(shard.current - 1), cutAt(shard.current));
}

function argValue(name: string): string | undefined {
  return process.argv
    .find((arg) => arg.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

function main(): void {
  const shard = parseShard(argValue("--shard") ?? "");
  const durationsPath = argValue("--durations");
  if (!durationsPath) throw new ShardPlanError("--durations is required.");
  const known = JSON.parse(
    readFileSync(durationsPath, "utf8"),
  ) as RecordedDurations;
  let report: ListReport;
  try {
    report = JSON.parse(readFileSync(0, "utf8")) as ListReport;
  } catch (error) {
    throw new ShardPlanError(
      `Could not parse Playwright --list JSON: ${(error as Error).message}`,
    );
  }
  const descriptions = listedTestDescriptions(report);
  if (descriptions.length === 0) {
    throw new ShardPlanError("Playwright listed no tests to shard.");
  }
  const durations = estimatedDurations(descriptions, known);
  const selected = balancedContiguousShard(descriptions, durations, shard);
  const unknown = descriptions.filter(
    (description) => known[durationKey(description)] === undefined,
  ).length;
  process.stderr.write(
    `Shard ${shard.current}/${shard.total}: ${selected.length} of ${descriptions.length} tests (${unknown} without a recorded duration)\n`,
  );
  process.stdout.write(selected.map((line) => `${line}\n`).join(""));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    process.stderr.write(`${(error as Error).message}\n`);
    process.exit(2);
  }
}
