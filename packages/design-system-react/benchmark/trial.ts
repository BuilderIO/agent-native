import assert from "node:assert/strict";
import { createHash } from "node:crypto";

import manifest from "../dist/manifest.json" with { type: "json" };
import tasks from "./tasks.json" with { type: "json" };

export const corpus = createHash("sha256")
  .update(JSON.stringify(tasks))
  .digest("hex");
export const arms = ["readme", "instructions", "mcp", "validation"] as const;
export const targets = {
  publicImports: 1,
  inventedAPIs: 0,
  typecheck: 1,
  selection: 0.95,
  semanticTokens: 0.98,
  unnecessaryControls: 0.05,
  criticalA11y: 0,
  lifecycle: 0.95,
  unassisted: 0.9,
  visual: 4.5,
};
export type Metric = keyof typeof targets;
export const metrics = Object.keys(targets) as Metric[];
export const lowerIsBetter = new Set<Metric>([
  "inventedAPIs",
  "unnecessaryControls",
  "criticalA11y",
]);
export const headless = new Set(["02", "11", "13"]);
export const lifecycle = new Set([
  "01",
  "03",
  "04",
  "07",
  "08",
  "09",
  "10",
  "12",
  "14",
  "15",
  "17",
  "18",
  "21",
  "24",
]);
const published = new Set(manifest.modules.map((entry) => entry.path));
const labels = new Map(tasks.map(({ id, gold }) => [id, gold]));

export function record(
  value: unknown,
): asserts value is Record<string, unknown> {
  assert(
    value && typeof value === "object" && !Array.isArray(value),
    "Expected a JSON object",
  );
}

function text(value: unknown, key: string) {
  assert(typeof value === "string" && value.trim(), `Missing ${key}`);
  return value;
}

function observation(value: unknown) {
  record(value);
  const id = text(value.id, "id");
  const arm = text(value.arm, "arm");
  assert(
    labels.has(id) && arms.some((name) => name === arm),
    `Unknown trial key ${arm}/${id}`,
  );
  const key = `${arm}/${id}`;
  const flag = (field: string) => {
    const input = value[field];
    assert(typeof input === "boolean", `${key}: expected boolean ${field}`);
    return input;
  };
  const count = (field: string) => {
    const input = value[field];
    assert(
      typeof input === "number" && Number.isSafeInteger(input) && input >= 0,
      `${key}: invalid ${field}`,
    );
    return input;
  };
  const { path, visual, seconds } = value;
  assert(
    path === null || (typeof path === "string" && path.trim()),
    `${key}: expected path or null`,
  );
  assert(
    typeof seconds === "number" && Number.isFinite(seconds) && seconds > 0,
    `${key}: invalid seconds`,
  );
  const ui = !headless.has(id);
  const behavior = flag("behavior");
  if (ui) {
    assert(
      typeof visual === "number" &&
        Number.isFinite(visual) &&
        ((visual >= 1 && visual <= 5) || (visual === 0 && !behavior)),
      `${key}: invalid visual score`,
    );
  } else {
    assert.equal(visual, null, `${key}: expected null visual score`);
  }
  if (!lifecycle.has(id))
    assert.equal(value.lifecycle, null, `${key}: expected null lifecycle`);
  const tokenUses = count("tokenUses");
  const tokenViolations = count("tokenViolations");
  const controls = count("controls");
  const unnecessaryControls = count("unnecessaryControls");
  assert(
    tokenViolations <= tokenUses && unnecessaryControls <= controls,
    `${key}: invalid counts`,
  );
  assert(
    ui || (tokenUses === 0 && controls === 0),
    `${key}: headless UI counts`,
  );
  const publicImports = flag("publicImports");
  assert(
    !publicImports || (path !== null && published.has(path)),
    `${key}: invalid public module`,
  );
  const assisted = flag("assisted");
  const typecheck = flag("typecheck");
  const inventedAPIs = count("inventedAPIs");
  const criticalA11y = count("criticalA11y");
  const selection = path === labels.get(id);
  const correctLifecycle = lifecycle.has(id) ? flag("lifecycle") : null;
  return {
    key,
    arm,
    id,
    seconds,
    calls: count("calls"),
    evidence: text(value.evidence, "evidence"),
    publicImports,
    inventedAPIs,
    typecheck,
    selection,
    tokenUses,
    tokenViolations,
    controls,
    unnecessaryControls,
    criticalA11y,
    lifecycle: correctLifecycle,
    visual: typeof visual === "number" ? visual : null,
    unassisted:
      !assisted &&
      behavior &&
      typecheck &&
      publicImports &&
      selection &&
      !inventedAPIs &&
      !criticalA11y &&
      correctLifecycle !== false,
  };
}

function summarize(rows: ReturnType<typeof observation>[]) {
  const sum = (fn: (row: ReturnType<typeof observation>) => number) =>
    rows.reduce((total, row) => total + fn(row), 0);
  const tokenUses = sum((row) => row.tokenUses);
  const controls = sum((row) => row.controls);
  assert(tokenUses > 0 && controls > 0, "No token or control audit coverage");
  const scores: Record<Metric, number> = {
    publicImports: rows.filter((r) => r.publicImports).length / rows.length,
    inventedAPIs: sum((r) => r.inventedAPIs),
    typecheck: rows.filter((r) => r.typecheck).length / rows.length,
    selection: rows.filter((r) => r.selection).length / rows.length,
    semanticTokens: (tokenUses - sum((r) => r.tokenViolations)) / tokenUses,
    unnecessaryControls: sum((r) => r.unnecessaryControls) / controls,
    criticalA11y: sum((r) => r.criticalA11y),
    lifecycle: rows.filter((r) => r.lifecycle).length / lifecycle.size,
    unassisted: rows.filter((r) => r.unassisted).length / rows.length,
    visual: sum((r) => r.visual ?? 0) / (tasks.length - headless.size),
  };
  const missed = metrics.filter((key) =>
    lowerIsBetter.has(key)
      ? scores[key] > targets[key]
      : scores[key] < targets[key],
  );
  return {
    scores,
    missed,
    tokenUses,
    controls,
    calls: sum((r) => r.calls),
    seconds: sum((r) => r.seconds),
    unsuccessful: rows.filter((r) => !r.unassisted).map((r) => r.id),
  };
}

export function scoreTrial(data: unknown, version: string) {
  record(data);
  assert.equal(data.version, version, "Trial release mismatch");
  assert.equal(data.corpus, corpus, "Trial corpus mismatch");
  assert(
    Array.isArray(data.runs) && data.runs.length === tasks.length * arms.length,
    "Expected every task in all four arms",
  );
  const rows = data.runs.map(observation);
  assert.equal(
    new Set(rows.map((r) => r.key)).size,
    rows.length,
    "Duplicate task and arm",
  );
  const group = (arm: string) => summarize(rows.filter((r) => r.arm === arm));
  return {
    model: text(data.model, "model"),
    settings: text(data.settings, "settings"),
    reviewer: text(data.reviewer, "reviewer"),
    arms: {
      readme: group("readme"),
      instructions: group("instructions"),
      mcp: group("mcp"),
      validation: group("validation"),
    },
  };
}
