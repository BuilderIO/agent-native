import { spawnSync } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
} from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { liveBenchLockHolder } from "./lib.ts";
import { isSweepStyle, SWEEP_STYLES } from "./sweep-styles.ts";

const { values } = parseArgs({
  options: {
    "base-url": { type: "string" },
    axis: { type: "string" },
    steps: { type: "string" },
    runs: { type: "string", default: "3" },
    out: { type: "string" },
    actions: { type: "string", default: "load,idle,zoom,pan,pan-zoomed" },
    fixed: { type: "string", default: "" },
    tag: { type: "string", default: "" },
    "keep-going": { type: "boolean", default: false },
    "until-broken": { type: "boolean", default: false },
    growth: { type: "string", default: "2" },
    "max-grown-steps": { type: "string", default: "12" },
    "max-screens": { type: "string", default: "16000" },
    "keep-sources": { type: "boolean", default: false },
  },
});

const AXES: Record<string, string> = {
  screens: "--screens",
  dom: "--dom",
  height: "--height",
  "image-mp": "--image-mp",
  loops: "--loops",
  style: "--style",
  "text-kb": "--text-kb",
};
const NUMERIC_AXES = new Set(Object.keys(AXES).filter((a) => a !== "style"));
const axis = values.axis ?? "";
const flag = AXES[axis];
if (!flag)
  throw new Error(`--axis must be one of ${Object.keys(AXES).join(", ")}`);
if (!values["base-url"]) throw new Error("--base-url is required");
if (!values.out) throw new Error("--out is required");
const steps = (values.steps ?? "").split(",").filter(Boolean);
if (!steps.length) throw new Error("--steps is required");
for (const step of steps) {
  if (NUMERIC_AXES.has(axis) && !Number.isFinite(Number(step)))
    throw new Error(`--steps for ${axis} must be numbers, got ${step}`);
  if (axis === "style" && !isSweepStyle(step))
    throw new Error(
      `--steps for style must be one of ${Object.keys(SWEEP_STYLES).join(", ")}, got ${step}`,
    );
}

const untilBroken = values["until-broken"];
const growth = Number(values.growth);
const maxGrownSteps = Number(values["max-grown-steps"]);
const maxScreens = Number(values["max-screens"]);
if (untilBroken) {
  if (axis !== "screens")
    throw new Error("--until-broken only supports --axis screens");
  if (!(growth > 1))
    throw new Error(`--growth must be a number over 1, got ${values.growth}`);
  if (!Number.isInteger(maxGrownSteps) || maxGrownSteps < 1)
    throw new Error("--max-grown-steps must be a positive integer");
  if (!Number.isInteger(maxScreens) || maxScreens < 1)
    throw new Error("--max-screens must be a positive integer");
}

const designDir = fileURLToPath(new URL("../..", import.meta.url));
const out = values.out.startsWith("/")
  ? values.out
  : `${process.cwd()}/${values.out}`;
const label = `${axis}${values.tag ? `+${values.tag}` : ""}`;
const fixed = values.fixed.split(" ").filter(Boolean);
mkdirSync(`${out}/sources`, { recursive: true });
mkdirSync(`${out}/runs`, { recursive: true });

const BROKEN_P95_MS = 33.4;
const SOURCE_GENERATION_FAILED = "source generation failed";

async function waitForQuietMachine() {
  for (let i = 0; i < 120; i += 1) {
    const other = liveBenchLockHolder();
    if (!other) return;
    console.log(`another benchmark is running (${other}); waiting 30s`);
    await new Promise((resolve) => setTimeout(resolve, 30_000));
  }
  throw new Error("another benchmark kept running for 60 minutes");
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  if (!s.length) return null;
  const mid = s.length >> 1;
  const at = (index: number) => s[index] ?? 0;
  return s.length % 2 ? at(mid) : (at(mid - 1) + at(mid)) / 2;
};
const r1 = (x: number | null) => (x === null ? null : Math.round(x * 10) / 10);

type ActionJson = {
  extra?: Record<string, unknown>;
  [metric: string]: unknown;
};
type BenchJson = {
  actionNames: string[];
  runs: { actions?: Record<string, ActionJson | undefined> }[];
  numbersValid: boolean;
  numbersInvalidReasons: string[];
  failures: {
    run: number;
    action: string;
    message: string;
    crashed?: boolean;
  }[];
  screenCount: number;
};
type ActionSummary = Record<string, number | number[] | null>;
type StepSummary = {
  exit: number;
  resultFolder: string | null;
  numbersValid: boolean;
  reason?: string;
  reasons?: string[];
  failures?: string[];
  crashed?: boolean;
  screenCount?: number;
  perAction?: Record<string, ActionSummary>;
};

function summarize(runDir: string, exit: number): StepSummary {
  const dirs = existsSync(runDir)
    ? readdirSync(runDir).filter((d) =>
        existsSync(`${runDir}/${d}/canvas-bench.json`),
      )
    : [];
  const newest = [...dirs].sort().pop();
  if (!newest)
    return {
      exit,
      resultFolder: null,
      numbersValid: false,
      reason: "no canvas-bench.json written",
    };
  const folder = `${runDir}/${newest}`;
  const json = JSON.parse(
    readFileSync(`${folder}/canvas-bench.json`, "utf8"),
  ) as BenchJson;
  const numbers = (list: unknown[]) =>
    list.filter((v): v is number => typeof v === "number");
  const perAction: Record<string, ActionSummary> = {};
  for (const name of json.actionNames) {
    const rows = json.runs.flatMap((r) => {
      const row = r.actions?.[name];
      return row ? [row] : [];
    });
    const col = (k: string) => numbers(rows.map((r) => r[k]));
    const ex = (k: string) => {
      const values = rows.map((r) => r.extra?.[k]);
      const someRunUnreadable = values.includes(null);
      return someRunUnreadable ? [] : numbers(values);
    };
    perAction[name] = {
      n: rows.length,
      p50: r1(median(col("frameP50Ms"))),
      p95: r1(median(col("frameP95Ms"))),
      p95All: col("frameP95Ms").map((v) => r1(v) ?? v),
      worst: r1(median(col("frameWorstMs"))),
      over50: median(col("framesOver50Ms")),
      loaf: median(col("longAnimationFrameCount")),
      idleHz: r1(median(col("idleHz"))),
      ready: r1(median(col("readyMs"))),
      allVisibleReadyMs: r1(median(ex("allVisibleReadyMs"))),
      canvasMountedMs: r1(median(ex("canvasMountedMs"))),
      heapUsedMb: r1(median(ex("heapUsedMb"))),
      pageHeapUsedMb: r1(median(ex("pageHeapUsedMb"))),
      screensHeapUsedMb: r1(median(ex("screensHeapUsedMb"))),
      pageRssMb: r1(median(ex("pageRssMb"))),
      screensRssMb: r1(median(ex("screensRssMb"))),
      gpuRssMb: r1(median(ex("gpuRssMb"))),
      browserRssMb: r1(median(ex("browserRssMb"))),
      totalRssMb: r1(median(ex("totalRssMb"))),
      pageFootprintMb: r1(median(ex("pageFootprintMb"))),
      screensFootprintMb: r1(median(ex("screensFootprintMb"))),
      gpuFootprintMb: r1(median(ex("gpuFootprintMb"))),
      browserFootprintMb: r1(median(ex("browserFootprintMb"))),
      totalFootprintMb: r1(median(ex("totalFootprintMb"))),
      liveIframesMax: median(ex("liveIframesMax")),
      fps: r1(median(ex("fps"))),
      steadyP95Ms: r1(median(ex("steadyP95Ms"))),
      gestureEdgeWorstMs: r1(median(ex("gestureEdgeWorstMs"))),
      framesOver100Ms: median(ex("framesOver100Ms")),
    };
  }
  return {
    exit,
    resultFolder: folder,
    numbersValid: json.numbersValid,
    reasons: json.numbersInvalidReasons,
    failures: json.failures.map(
      (f) => `run ${f.run} [${f.action}]: ${f.message.slice(0, 300)}`,
    ),
    crashed: json.failures.some((f) => f.crashed === true),
    screenCount: json.screenCount,
    perAction,
  };
}

let brokenStreak = 0;
let lastGood: string | null = null;
let firstBroken: string | null = null;
let noBreakReason = null as string | null;
let grown = 0;
const queue = [...steps];
const nextStep = (): string | undefined => {
  const given = queue.shift();
  if (given !== undefined || !untilBroken) return given;
  if (grown >= maxGrownSteps) {
    noBreakReason = `no break within ${maxGrownSteps} grown steps`;
    return undefined;
  }
  const next = Math.ceil(Number(lastStep) * growth);
  if (next > maxScreens) {
    noBreakReason = `no break up to ${lastStep} screens (--max-screens ${maxScreens})`;
    return undefined;
  }
  grown += 1;
  return String(next);
};
let lastStep = steps[steps.length - 1] as string;
for (let step = nextStep(); step !== undefined; step = nextStep()) {
  lastStep = step;
  await waitForQuietMachine();
  const name = `${label}-${step}`;
  const source = `${out}/sources/${name}.json`;
  const generated = spawnSync(
    "pnpm",
    [
      "exec",
      "tsx",
      "scripts/canvas-bench/make-sweep-source.ts",
      ...fixed,
      flag,
      step,
      "--out",
      source,
      "--title",
      `bp ${name}`,
    ],
    {
      cwd: designDir,
      stdio: "inherit",
      shell: process.platform === "win32",
    },
  );
  const generationFailed = generated.status !== 0;
  const killedBy = generated.signal ? `killed by ${generated.signal}` : null;
  const generationFailure = killedBy
    ? `${SOURCE_GENERATION_FAILED} (${killedBy})`
    : SOURCE_GENERATION_FAILED;
  if (generationFailed) {
    console.log(
      `source generation failed for ${name} (${generated.error?.message ?? killedBy ?? `exit ${generated.status}`})`,
    );
    rmSync(source, { force: true });
  }
  const runDir = `${out}/runs/${name}`;
  let result: StepSummary = {
    exit: -1,
    resultFolder: null,
    numbersValid: false,
  };
  if (generationFailed) {
    result = {
      exit: generated.status ?? -1,
      resultFolder: null,
      numbersValid: false,
      reason: generationFailure,
    };
  }
  for (let attempt = 1; !generationFailed && attempt <= 2; attempt += 1) {
    rmSync(runDir, { recursive: true, force: true });
    console.log(`=== ${name} (attempt ${attempt}) ===`);
    const proc = spawnSync(
      "pnpm",
      [
        "exec",
        "tsx",
        "scripts/canvas-bench/canvas-bench.ts",
        "--base-url",
        values["base-url"],
        "--source",
        source,
        "--action",
        values.actions,
        "--runs",
        values.runs,
        "--out",
        runDir,
      ],
      {
        cwd: designDir,
        encoding: "utf8",
        maxBuffer: 256 * 1024 * 1024,
        shell: process.platform === "win32",
      },
    );
    mkdirSync(runDir, { recursive: true });
    appendFileSync(`${runDir}/console.log`, `${proc.stdout}\n${proc.stderr}`);
    result = summarize(runDir, proc.status ?? -1);
    const spoiled = !result.numbersValid && !result.failures?.length;
    if (!spoiled) break;
  }
  if (!values["keep-sources"]) rmSync(source, { force: true });
  const actionsP95 = ["zoom", "pan", "pan-zoomed"]
    .map((a) => result.perAction?.[a]?.["p95"])
    .filter((v): v is number => typeof v === "number");
  const broken =
    result.exit !== 0 ||
    result.numbersValid !== true ||
    actionsP95.some((v) => v > BROKEN_P95_MS);
  const record = { axis, step, label, fixed, broken, ...result };
  appendFileSync(`${out}/results.jsonl`, `${JSON.stringify(record)}\n`);
  console.log(JSON.stringify(record, null, 1).slice(0, 3000));
  if (untilBroken && broken) {
    firstBroken = step;
    const reason = generationFailed
      ? generationFailure
      : result.crashed
        ? "renderer crash"
        : result.failures?.length
          ? "action failed"
          : result.exit !== 0 || !result.numbersValid
            ? "run did not produce valid numbers"
            : `p95 over ${BROKEN_P95_MS} ms`;
    const ceiling = {
      kind: "ceiling",
      axis,
      label,
      fixed,
      lastGood,
      firstBroken,
      reason,
    };
    appendFileSync(`${out}/results.jsonl`, `${JSON.stringify(ceiling)}\n`);
    console.log(JSON.stringify(ceiling));
    break;
  }
  if (!broken) lastGood = step;
  brokenStreak = broken ? brokenStreak + 1 : 0;
  if (brokenStreak >= 2 && !values["keep-going"]) {
    console.log(`two steps in a row broken on ${axis}; stopping this axis`);
    break;
  }
}
if (untilBroken && firstBroken === null && noBreakReason !== null) {
  const ceiling = {
    kind: "ceiling",
    axis,
    label,
    fixed,
    lastGood,
    firstBroken: null,
    reason: noBreakReason,
  };
  appendFileSync(`${out}/results.jsonl`, `${JSON.stringify(ceiling)}\n`);
  console.log(JSON.stringify(ceiling));
}
