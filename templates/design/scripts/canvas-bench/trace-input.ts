import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";

export type ReplayStep =
  | { tMs: number; kind: "move" | "down" | "up"; x: number; y: number }
  | { tMs: number; kind: "wheel"; x: number; y: number; sign: 1 | -1 }
  | { tMs: number; kind: "pinch"; x: number; y: number; sign: 1 | -1 };

export type TraceInput = {
  sha256: string;
  first: ReplayStep;
  steps: ReplayStep[];
  spanMs: number;
  counts: Record<ReplayStep["kind"], number>;
};

export type TraceWindow = { fromS: number; toS: number };

type RawInput = { ts: number; name: string };
type RawHit = { ts: number; x: number; y: number };

const INPUT_PREFIX = "InputLatency::";
const BURST_GAP_US = 300_000;
const HIT_LAG_US = 30_000;

export function parseTraceWindow(
  value: string | undefined,
): TraceWindow | null {
  if (value === undefined) return null;
  const match = /^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/.exec(value);
  const fromS = Number(match?.[1]);
  const toS = Number(match?.[2]);
  if (!match || toS <= fromS) {
    throw new Error(
      `--trace-window must be <fromS>-<toS> in seconds from the first input, with toS > fromS, got ${value}`,
    );
  }
  return { fromS, toS };
}

export async function readTraceInput(
  path: string,
  window: TraceWindow | null,
): Promise<TraceInput> {
  const inputs: RawInput[] = [];
  const hits: RawHit[] = [];
  let dpr = 1;
  const hash = createHash("sha256");
  const file = createReadStream(path).on("data", (chunk) => hash.update(chunk));
  const lines = createInterface({ input: file, crlfDelay: Infinity });
  for await (const raw of lines) {
    if (raw.includes('"hostDPR"')) {
      dpr = Number(/"hostDPR":\s*([\d.]+)/.exec(raw)?.[1] ?? dpr);
      continue;
    }
    const isInput = raw.includes(INPUT_PREFIX) && raw.includes('"ph":"b"');
    const isHit = raw.includes('"name":"HitTest"');
    if (!isInput && !isHit) continue;
    const trimmed = raw.trim().replace(/,$/, "");
    if (!trimmed.startsWith("{")) continue;
    const event = JSON.parse(trimmed) as {
      name: string;
      ts: number;
      args?: { endData?: { x?: number; y?: number } };
    };
    if (isHit) {
      const end = event.args?.endData;
      if (typeof end?.x === "number" && typeof end.y === "number") {
        hits.push({ ts: event.ts, x: end.x / dpr, y: end.y / dpr });
      }
    } else {
      inputs.push({
        ts: event.ts,
        name: event.name.slice(INPUT_PREFIX.length),
      });
    }
  }
  const sha256 = hash.digest("hex");
  inputs.sort((a, b) => a.ts - b.ts);
  hits.sort((a, b) => a.ts - b.ts);
  if (!inputs.length) {
    throw new Error(
      `${path} has no InputLatency events; record with input, and export from DevTools (one event per line)`,
    );
  }
  if (!hits.length) {
    throw new Error(
      `${path} has no HitTest events, so pointer positions are unknown`,
    );
  }

  const origin = inputs.reduce(
    (min, input) => Math.min(min, input.ts),
    Infinity,
  );
  const fromUs = origin + (window?.fromS ?? 0) * 1e6;
  const toUs = window ? origin + window.toS * 1e6 : Infinity;
  const steps: ReplayStep[] = [];
  const upcomingHits = hits[Symbol.iterator]();
  let nextHit = upcomingHits.next();
  let position: RawHit | null = null;
  let burstSign: 1 | -1 = -1;
  let lastWheelTs = -Infinity;
  let pinchSign: 1 | -1 = -1;
  let lastX = NaN;
  let lastY = NaN;
  let firstTs: number | null = null;
  let first: ReplayStep | undefined;
  let last: ReplayStep | undefined;
  for (const input of inputs) {
    while (!nextHit.done && nextHit.value.ts < input.ts) {
      position = nextHit.value;
      nextHit = upcomingHits.next();
    }
    const located =
      !nextHit.done && nextHit.value.ts - input.ts <= HIT_LAG_US
        ? nextHit.value
        : position;
    if (input.name === "GesturePinchBegin") pinchSign = -pinchSign as 1 | -1;
    if (input.name === "MouseWheel" && input.ts - lastWheelTs > BURST_GAP_US) {
      burstSign = -burstSign as 1 | -1;
    }
    if (input.name === "MouseWheel") lastWheelTs = input.ts;
    if (input.ts < fromUs || input.ts > toUs || !located) continue;
    firstTs ??= input.ts;
    const base = {
      tMs: (input.ts - firstTs) / 1000,
      x: located.x,
      y: located.y,
    };
    let step: ReplayStep | null = null;
    if (input.name === "MouseMove") {
      if (located.x === lastX && located.y === lastY) continue;
      step = { ...base, kind: "move" };
    } else if (input.name === "MouseDown") step = { ...base, kind: "down" };
    else if (input.name === "MouseUp") step = { ...base, kind: "up" };
    else if (input.name === "MouseWheel") {
      step = { ...base, kind: "wheel", sign: burstSign };
    } else if (input.name === "GesturePinchUpdate") {
      step = { ...base, kind: "pinch", sign: pinchSign };
    }
    if (step) {
      steps.push(step);
      lastX = located.x;
      lastY = located.y;
      first ??= step;
      last = step;
    }
  }
  if (!first || !last) {
    throw new Error(
      `no replayable input in ${path}${window ? ` between ${window.fromS}s and ${window.toS}s` : ""}`,
    );
  }
  const counts = { move: 0, down: 0, up: 0, wheel: 0, pinch: 0 };
  for (const step of steps) counts[step.kind] += 1;
  return { sha256, first, steps, spanMs: last.tMs, counts };
}
