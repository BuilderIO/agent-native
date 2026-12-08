import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { searchDesignSystem } from "../dist/discovery.js";
import manifest from "../dist/manifest.json" with { type: "json" };
import tasks from "./tasks.json" with { type: "json" };

const modules = new Map(manifest.modules.map((entry) => [entry.path, entry]));
const labels = new Map(tasks.map((task) => [task.id, task.gold]));
type Arm = "literal" | "intent";
assert.equal(modules.size, manifest.modules.length, "Duplicate module paths");
assert.equal(tasks.length, 25);
assert.equal(labels.size, tasks.length, "Duplicate task IDs");
assert.equal(new Set(tasks.map((task) => task.prompt)).size, tasks.length);
for (const task of tasks) {
  assert(task.id.trim() && task.prompt.trim() && task.check.trim());
  assert(
    modules.has(task.gold),
    `Unknown gold path for ${task.id}: ${task.gold}`,
  );
}

function words(text: string) {
  return new Set(
    text
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .toLowerCase()
      .match(/[a-z0-9]+/g),
  );
}

const index = manifest.modules.map(({ path, exports }) => ({
  path,
  terms: words([path.slice(path.lastIndexOf("/") + 1), ...exports].join(" ")),
}));
const frequencies = new Map<string, number>();
for (const { terms } of index) {
  for (const term of terms)
    frequencies.set(term, (frequencies.get(term) ?? 0) + 1);
}

function literal(query: string) {
  const tokens = words(query);
  return index
    .map(({ path, terms }) => {
      let score = 0;
      for (const token of tokens) {
        const frequency = frequencies.get(token);
        if (frequency && terms.has(token))
          score += Math.log(1 + index.length / frequency);
      }
      return { path, score };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
}

function lookup(arm: Arm, query: string) {
  const matches =
    arm === "literal" ? literal(query) : searchDesignSystem(query);
  const paths = matches.map((match) => match.path);
  assert(
    paths.length <= 5 && new Set(paths).size === paths.length,
    "Expected up to five distinct results",
  );
  return paths.map((path) => {
    const entry = modules.get(path);
    assert(entry, `Unpublished search result: ${path}`);
    return { path, exports: entry.exports, types: entry.types };
  });
}

export function retrieval() {
  const cases = tasks.map(({ id, prompt, gold }) => {
    const rank = (arm: Arm) => {
      const position = lookup(arm, prompt).findIndex(
        ({ path }) => path === gold,
      );
      return position === -1 ? null : position + 1;
    };
    return { id, gold, literal: rank("literal"), intent: rank("intent") };
  });
  const metrics = (arm: Arm) => {
    const ranks = cases.map((row) => row[arm]);
    const hit = (k: number) =>
      ranks.filter((r) => r !== null && r <= k).length / ranks.length;
    return {
      hitAt1: hit(1),
      hitAt3: hit(3),
      hitAt5: hit(5),
      mrrAt5:
        ranks.reduce<number>(
          (sum, rank) => sum + (rank === null ? 0 : 1 / rank),
          0,
        ) / ranks.length,
    };
  };
  return {
    kind: "retrieval",
    version: manifest.version,
    tasks: cases.length,
    modules: modules.size,
    enrichedModules: manifest.modules.filter(
      (entry) =>
        "intents" in entry &&
        Array.isArray(entry.intents) &&
        entry.intents.length > 0 &&
        entry.intents.every(
          (intent) => typeof intent === "string" && intent.trim(),
        ),
    ).length,
    literal: metrics("literal"),
    intent: metrics("intent"),
    cases,
  };
}

function scoreAgentRuns(file: string) {
  const data: Record<string, unknown> = JSON.parse(
    readFileSync(file === "-" ? 0 : file, "utf8"),
  );
  assert.equal(data.version, manifest.version, "Release mismatch");
  for (const field of ["model", "settings", "reviewer"]) {
    assert(
      typeof data[field] === "string" && data[field].trim(),
      `Missing ${field}`,
    );
  }
  assert(
    Array.isArray(data.runs) && data.runs.length === 2 * tasks.length,
    "Supply both arms for every task",
  );
  const seen = new Set<string>();
  const rows = data.runs.map((run: Record<string, unknown>) => {
    const {
      id,
      arm,
      path,
      evidence,
      build,
      behavior,
      accessible,
      seconds,
      calls,
    } = run;
    assert(typeof id === "string" && labels.has(id), "Unknown task");
    assert(arm === "literal" || arm === "intent", `Unknown arm for ${id}`);
    const key = `${arm}/${id}`;
    assert(!seen.has(key), `Duplicate run ${key}`);
    seen.add(key);
    assert(
      path === null || (typeof path === "string" && path.trim()),
      `Missing path or null for ${key}`,
    );
    assert(
      typeof evidence === "string" && evidence.trim(),
      `Missing evidence for ${key}`,
    );
    assert(
      typeof seconds === "number" && Number.isFinite(seconds) && seconds > 0,
      `Invalid duration for ${key}`,
    );
    assert(
      typeof calls === "number" && Number.isSafeInteger(calls) && calls >= 0,
      `Invalid calls for ${key}`,
    );
    assert(
      typeof build === "boolean" &&
        typeof behavior === "boolean" &&
        typeof accessible === "boolean",
      `Invalid checks for ${key}`,
    );
    const correct = path === labels.get(id);
    return {
      arm,
      id,
      path,
      build,
      behavior,
      accessible,
      evidence,
      correct,
      success: correct && build && behavior && accessible,
      seconds,
      calls,
    };
  });
  const summary = (arm: Arm) => {
    const group = rows.filter((row) => row.arm === arm);
    return {
      runs: group.length,
      correctPathRate: group.filter((row) => row.correct).length / group.length,
      taskSuccessRate: group.filter((row) => row.success).length / group.length,
      meanSeconds:
        group.reduce((sum, row) => sum + row.seconds, 0) / group.length,
      meanCalls: group.reduce((sum, row) => sum + row.calls, 0) / group.length,
    };
  };
  return {
    kind: "reviewed-agent-runs",
    version: data.version,
    model: data.model,
    settings: data.settings,
    reviewer: data.reviewer,
    literal: summary("literal"),
    intent: summary("intent"),
    rows,
  };
}

export function retrievalFailures(report: ReturnType<typeof retrieval>) {
  const { intent, literal, modules, enrichedModules } = report;
  const checks = [
    [
      enrichedModules === modules,
      `Only ${enrichedModules}/${modules} modules have valid intents`,
    ],
    [intent.hitAt1 >= 0.6, `Hit@1 ${intent.hitAt1} below 0.60`],
    [intent.hitAt3 >= 0.8, `Hit@3 ${intent.hitAt3} below 0.80`],
    [
      intent.mrrAt5 >= literal.mrrAt5 + 0.1,
      `MRR@5 ${intent.mrrAt5} needs a 0.10 gain over ${literal.mrrAt5}`,
    ],
  ] as const;
  return checks.filter(([ok]) => !ok).map(([, message]) => message);
}

function main(args: string[]) {
  const [flag, value, query] = args;
  if (args.length === 0) return retrieval();
  if (flag === "--check" && args.length === 1) {
    const report = retrieval();
    const failures = retrievalFailures(report);
    for (const kind of ["exports", "types"] as const) {
      const symbols = new Set(manifest.modules.flatMap((entry) => entry[kind]));
      for (const symbol of symbols) {
        const [match] = searchDesignSystem(symbol, 1);
        assert(
          match?.[kind].includes(symbol),
          "Exact public symbol lookup failed for " + symbol,
        );
      }
    }
    if (failures.length) {
      console.error(failures.join("\n"));
      process.exitCode = 1;
    }
    return report;
  }
  if (flag === "--prompts" && args.length === 1)
    return tasks.map(({ id, prompt, check }) => ({ id, prompt, check }));
  if (
    flag === "--lookup" &&
    (value === "literal" || value === "intent") &&
    query?.trim() &&
    args.length === 3
  )
    return lookup(value, query);
  if (flag === "--score" && value && args.length === 2)
    return scoreAgentRuns(value);
  throw new Error(
    'Usage: node benchmark/run.ts [--check | --prompts | --lookup literal|intent "query" | --score results.json]',
  );
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  console.log(JSON.stringify(main(process.argv.slice(2)), null, 2));
}
