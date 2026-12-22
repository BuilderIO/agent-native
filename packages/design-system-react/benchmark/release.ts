import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { retrieval, retrievalFailures } from "./run.ts";
import {
  arms,
  corpus,
  lowerIsBetter,
  metrics,
  record,
  scoreTrial,
  targets,
} from "./trial.ts";

const kind = "editor-benchmark-v1";
type Trial = ReturnType<typeof scoreTrial>;
type Retrieval = ReturnType<typeof retrieval>;

function delta(current: number, previous: unknown, lower = false) {
  assert(
    typeof previous === "number" && Number.isFinite(previous),
    "Missing prior metric",
  );
  const change = current - previous;
  return { change, regression: lower ? change > 0 : change < 0 };
}

function compareTrials(current: Trial | null, previous: unknown) {
  if (previous !== null) record(previous);
  if (previous === null || current === null) return { status: "unmeasured" };
  if (
    current.model !== previous.model ||
    current.settings !== previous.settings
  ) {
    return { status: "changed-model-or-settings" };
  }
  const prior = previous.arms;
  record(prior);
  const changes = arms.map((arm) => {
    const group = prior[arm];
    record(group);
    const scores = group.scores;
    record(scores);
    return {
      arm,
      metrics: Object.fromEntries(
        metrics.map((key) => [
          key,
          delta(
            current.arms[arm].scores[key],
            scores[key],
            lowerIsBetter.has(key),
          ),
        ]),
      ),
    };
  });
  return { status: "compared", changes };
}

function compare(current: Retrieval, trial: Trial | null, previous: unknown) {
  record(previous);
  assert.equal(previous.kind, kind, "Unknown baseline format");
  assert.equal(previous.corpus, corpus, "Baseline task corpus differs");
  const prior = previous.retrieval;
  record(prior);
  const scores = prior.intent;
  record(scores);
  assert(
    typeof prior.version === "string" && prior.version.trim(),
    "Missing baseline version",
  );
  assert(
    Array.isArray(prior.cases) && prior.cases.length === current.cases.length,
    "Incomplete baseline",
  );
  const byId = new Map(
    prior.cases.map((item: unknown) => {
      record(item);
      return [item.id, item] as const;
    }),
  );
  const losses = current.cases.flatMap(({ id, gold, intent }) => {
    const before = byId.get(id);
    assert(before && before.gold === gold, `Incompatible baseline case ${id}`);
    const rank = before.intent;
    assert(
      rank === null ||
        (typeof rank === "number" &&
          Number.isInteger(rank) &&
          rank >= 1 &&
          rank <= 5),
      "Invalid rank",
    );
    return rank !== null && (intent === null || intent > rank)
      ? [{ id, before: rank, after: intent }]
      : [];
  });
  const keys = ["hitAt1", "hitAt3", "hitAt5", "mrrAt5"] as const;
  return {
    version: prior.version,
    retrieval: Object.fromEntries(
      keys.map((key) => [key, delta(current.intent[key], scores[key])]),
    ),
    losses,
    agents: compareTrials(trial, previous.trial),
  };
}

export function releaseReport(
  current: Retrieval,
  trial: Trial | null,
  previous?: unknown,
) {
  const failures: string[] = retrievalFailures(current);
  if (trial)
    failures.push(
      ...trial.arms.validation.missed.map(
        (key) => `Validation arm missed ${key}`,
      ),
    );
  return {
    kind,
    corpus,
    retrieval: current,
    targets,
    agentStatus: trial ? "reviewed" : "unmeasured",
    trial,
    comparison:
      previous === undefined ? null : compare(current, trial, previous),
    failures,
  };
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const { values } = parseArgs({
    options: { trial: { type: "string" }, previous: { type: "string" } },
  });
  const read = (file: string): unknown =>
    JSON.parse(readFileSync(file, "utf8"));
  const current = retrieval();
  const report = releaseReport(
    current,
    values.trial === undefined
      ? null
      : scoreTrial(read(values.trial), current.version),
    values.previous === undefined ? undefined : read(values.previous),
  );
  console.log(JSON.stringify(report, null, 2));
  if (report.failures.length) {
    console.error(report.failures.join("\n"));
    process.exitCode = 1;
  }
}
