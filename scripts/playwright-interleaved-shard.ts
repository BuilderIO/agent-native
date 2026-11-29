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

export class ShardPlanError extends Error {}

export function parseShard(value: string): { current: number; total: number } {
  const match = /^(\d+)\/(\d+)$/u.exec(value);
  const current = Number(match?.[1]);
  const total = Number(match?.[2]);
  if (!match || current < 1 || total < 1 || current > total) {
    throw new ShardPlanError(`Invalid --shard value: ${value}`);
  }
  return { current, total };
}

// Playwright's --shard hands each shard a contiguous slice of the run order, so
// one slow spec file lands whole on one runner and sets the matrix wall clock.
// Dealing tests round-robin spreads every file across the matrix instead.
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
    const file = fileSuite.file ?? fileSuite.title;
    visit(fileSuite, file, []);
  }
  return descriptions;
}

export function interleavedShard(
  descriptions: readonly string[],
  shard: { current: number; total: number },
): string[] {
  return descriptions.filter(
    (_, index) => index % shard.total === shard.current - 1,
  );
}

function main(): void {
  const shardArg = process.argv.find((arg) => arg.startsWith("--shard="));
  const shard = parseShard(shardArg?.slice("--shard=".length) ?? "");
  const raw = readFileSync(0, "utf8");
  let report: ListReport;
  try {
    report = JSON.parse(raw) as ListReport;
  } catch (error) {
    throw new ShardPlanError(
      `Could not parse Playwright --list JSON: ${(error as Error).message}`,
    );
  }
  const descriptions = listedTestDescriptions(report);
  if (descriptions.length === 0) {
    throw new ShardPlanError("Playwright listed no tests to shard.");
  }
  const selected = interleavedShard(descriptions, shard);
  process.stderr.write(
    `Shard ${shard.current}/${shard.total}: ${selected.length} of ${descriptions.length} tests\n`,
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
