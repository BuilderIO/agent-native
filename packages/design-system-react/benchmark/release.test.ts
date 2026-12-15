import assert from "node:assert/strict";
import test from "node:test";

import { releaseReport } from "./release.ts";
import { retrieval } from "./run.ts";
import tasks from "./tasks.json" with { type: "json" };
import { arms, corpus, headless, lifecycle, scoreTrial } from "./trial.ts";

const current = retrieval();
function fixture() {
  return {
    version: current.version,
    corpus,
    model: "test",
    settings: "test",
    reviewer: "test",
    runs: arms.flatMap((arm) =>
      tasks.map(({ id, gold }) => ({
        id,
        arm,
        path: gold,
        evidence: "fixture",
        seconds: 2,
        calls: 3,
        publicImports: true,
        inventedAPIs: 0,
        typecheck: true,
        behavior: true,
        assisted: false,
        tokenUses: headless.has(id) ? 0 : 100,
        tokenViolations: 0,
        controls: headless.has(id) ? 0 : 20,
        unnecessaryControls: 0,
        criticalA11y: 0,
        lifecycle: lifecycle.has(id) ? true : null,
        visual: headless.has(id) ? null : 5,
      })),
    ),
  };
}

await test("reports missing model evidence and individual retrieval losses without inventing a trial", () => {
  const before = releaseReport(current, null);
  const after = structuredClone(current);
  const hit = after.cases.find((row) => row.intent === 1);
  assert.ok(hit);
  hit.intent = null;
  after.intent.hitAt1 -= 1 / tasks.length;
  const report = releaseReport(after, null, before);
  assert.equal(report.agentStatus, "unmeasured");
  assert.equal(report.comparison?.agents.status, "unmeasured");
  assert.deepEqual(report.comparison.losses, [
    { id: hit.id, before: 1, after: null },
  ]);
  assert.equal(report.comparison.retrieval.hitAt1?.regression, true);
  assert.throws(
    () => releaseReport(current, null, { ...before, corpus: "different" }),
    /corpus/,
  );
});

await test("enforces all ten goals on the validation arm and keeps control outcomes separate", () => {
  const data = fixture();
  const baseline = releaseReport(current, scoreTrial(data, current.version));
  for (const row of data.runs) {
    if (row.arm !== "validation") continue;
    Object.assign(row, {
      path: "unknown",
      publicImports: false,
      inventedAPIs: 1,
      typecheck: false,
      assisted: true,
      criticalA11y: 1,
    });
    if (row.visual !== null)
      Object.assign(row, {
        visual: 4,
        tokenViolations: 3,
        unnecessaryControls: 2,
      });
    if (row.lifecycle !== null) row.lifecycle = false;
  }
  const trial = scoreTrial(data, current.version);
  assert.deepEqual(trial.arms.readme.missed, []);
  assert.deepEqual(trial.arms.validation.scores, {
    publicImports: 0,
    inventedAPIs: 25,
    typecheck: 0,
    selection: 0,
    semanticTokens: 0.97,
    unnecessaryControls: 0.1,
    criticalA11y: 25,
    lifecycle: 0,
    unassisted: 0,
    visual: 4,
  });
  const report = releaseReport(current, trial, baseline);
  assert.equal(report.failures.length, 10);
  const deltas = report.comparison?.agents.changes?.find(
    (item) => item.arm === "validation",
  );
  assert.equal(deltas?.metrics.inventedAPIs?.regression, true);
  assert.equal(deltas.metrics.visual?.regression, true);
  const changedModel = releaseReport(
    current,
    { ...trial, model: "other" },
    baseline,
  );
  assert.equal(
    changedModel.comparison?.agents.status,
    "changed-model-or-settings",
  );
});

await test("rejects partial, duplicate, unaudited and internally inconsistent trial data", () => {
  const data = fixture();
  const score = () => scoreTrial(data, current.version);
  const row = data.runs.pop();
  assert.ok(row);
  assert.throws(score, /every task/);
  const first = data.runs[0];
  assert.ok(first);
  data.runs.push(first);
  assert.throws(score, /Duplicate/);
  data.runs[data.runs.length - 1] = row;
  row.tokenViolations = row.tokenUses + 1;
  assert.throws(score, /counts/);
  row.tokenViolations = 0;
  const original = row.path;
  row.path = "@agent-native/design-system-react/private/unknown";
  assert.throws(score, /invalid public module/);
  row.path = original;
  row.evidence = "";
  assert.throws(score, /evidence/);
});
