import { createReadStream, createWriteStream, rmSync } from "node:fs";
import { createInterface } from "node:readline";

import type { Browser, CDPSession } from "@playwright/test";

import { SanityFailure, percentile, round } from "./lib.ts";

const CATEGORIES = [
  "disabled-by-default-devtools.timeline.frame",
  "devtools.timeline",
  "disabled-by-default-devtools.timeline",
  "toplevel",
  "blink.user_timing",
];
export const PRESENTED_LONG_TASK_MS = 50;
const PRESENTED_STATES = new Set([
  "STATE_PRESENTED_ALL",
  "STATE_PRESENTED_PARTIAL",
]);
const PID_MARK_PREFIX = "canvas-bench-page-";

export type ProcessLongTasks = {
  found: boolean;
  pids: number[];
  count: number | null;
  totalMs: number | null;
  worstMs: number | null;
};
export type PresentedMetrics = {
  windows: number;
  tracedMs: number;
  pageRendererPid: number[];
  pageRendererPidFound: boolean;
  presentedCount: number;
  droppedCount: number;
  noUpdateDesiredCount: number;
  presentedIntervalP50Ms: number | null;
  presentedIntervalP95Ms: number | null;
  presentedIntervalWorstMs: number | null;
  presentedGapsOver50Ms: number;
  presentedGapsOver100Ms: number;
  presentedGapsOver100MsDuringInput?: number;
  longTaskThresholdMs: number;
  longTasks: {
    pageMain: ProcessLongTasks;
    screensProcess: ProcessLongTasks;
    gpuMain: ProcessLongTasks;
  };
};

type TraceEvent = {
  ph?: string;
  name?: string;
  pid?: number;
  tid?: number;
  ts?: number;
  dur?: number;
  id?: string;
  id2?: { local?: string; global?: string };
  args?: Record<string, unknown>;
};

type WindowStats = {
  tracedMs: number;
  pageRendererPid: number;
  intervalsMs: number[];
  presentedAtPageMs: number[];
  presented: number;
  dropped: number;
  noUpdate: number;
  tasks: Record<"pageMain" | "screens" | "gpuMain", number[]>;
  screensPids: number[];
  gpuPids: number[];
  pageMainSeen: boolean;
  gpuMainSeen: boolean;
};

export class FrameTraceWindow {
  private constructor(
    private readonly session: CDPSession,
    private readonly file: string,
    private readonly markName: string,
  ) {}

  static async start(
    browser: Browser,
    file: string,
    markName: string,
  ): Promise<FrameTraceWindow> {
    const session = await browser.newBrowserCDPSession();
    await session.send("Tracing.start", {
      transferMode: "ReturnAsStream",
      streamFormat: "json",
      traceConfig: {
        recordMode: "recordAsMuchAsPossible",
        includedCategories: CATEGORIES,
      },
    });
    return new FrameTraceWindow(session, file, `${PID_MARK_PREFIX}${markName}`);
  }

  get pidMark() {
    return this.markName;
  }

  async stopToFile(): Promise<void> {
    const complete = new Promise<{ stream: string; dataLoss: boolean }>(
      (resolve, reject) => {
        this.session.once("Tracing.tracingComplete", (event) => {
          if (event.stream) {
            resolve({
              stream: event.stream,
              dataLoss: event.dataLossOccurred === true,
            });
          } else {
            reject(new SanityFailure("Tracing.tracingComplete had no stream"));
          }
        });
      },
    );
    await this.session.send("Tracing.end");
    const { stream: handle, dataLoss } = await complete;
    const out = createWriteStream(this.file);
    try {
      for (;;) {
        const chunk = await this.session.send("IO.read", {
          handle,
          size: 1 << 20,
        });
        if (chunk.data) {
          if (!out.write(chunk.data)) {
            await new Promise<void>((resolve) =>
              out.once("drain", () => resolve()),
            );
          }
        }
        if (chunk.eof) break;
      }
      await this.session.send("IO.close", { handle });
      if (dataLoss) {
        throw new SanityFailure(
          `trace ${this.file} lost events (the trace buffer overflowed); its metrics describe only part of the run`,
        );
      }
    } finally {
      await new Promise<void>((resolve) => out.end(() => resolve()));
      await this.session.detach().catch(() => {});
    }
  }

  async abort(): Promise<void> {
    await this.session.send("Tracing.end").catch(() => {});
    await this.session.detach().catch(() => {});
  }
}

async function* traceEvents(file: string): AsyncGenerator<TraceEvent> {
  const lines = createInterface({
    input: createReadStream(file),
    crlfDelay: Infinity,
  });
  let seen = 0;
  for await (const raw of lines) {
    let line = raw
      .trim()
      .replace(/^\{"traceEvents":\s*\[/, "")
      .replace(/,$/, "");
    const footer = line.indexOf('],"metadata":');
    if (footer !== -1) line = line.slice(0, footer);
    if (line.startsWith("{")) {
      let event: TraceEvent;
      try {
        event = JSON.parse(line) as TraceEvent;
      } catch {
        throw new SanityFailure(
          `trace ${file} has a line that is not one JSON event: ${line.slice(0, 120)}`,
        );
      }
      seen += 1;
      yield event;
    }
    if (footer !== -1) break;
  }
  if (!seen) throw new SanityFailure(`trace ${file} contains no events`);
}

export async function analyzeTraceWindow(
  file: string,
  markName: string,
  markPageMs: number,
): Promise<WindowStats> {
  const processNames = new Map<number, string>();
  const threadNames = new Map<string, string>();
  const presentedTsByPid = new Map<number, number[]>();
  const stateCounts = new Map<number, Partial<Record<string, number>>>();
  const openReporters = new Map<string, string>();
  const runTaskThreads = new Set<string>();
  const longTasks: { pid: number; tid: number; ms: number }[] = [];
  let pageRendererPid: number | null = null;
  let markTs: number | null = null;
  let minTs = Infinity;
  let maxTs = -Infinity;
  for await (const e of traceEvents(file)) {
    if (e.ph === "M") {
      const name = (e.args?.name as string | undefined) ?? "";
      if (e.name === "process_name" && e.pid !== undefined) {
        processNames.set(e.pid, name);
      } else if (e.name === "thread_name") {
        threadNames.set(`${e.pid}:${e.tid}`, name);
      }
      continue;
    }
    if (typeof e.ts === "number" && e.ts > 0) {
      minTs = Math.min(minTs, e.ts);
      maxTs = Math.max(maxTs, e.ts);
    }
    if (e.name === markName && e.pid !== undefined) {
      pageRendererPid = e.pid;
      if (typeof e.ts === "number") markTs = e.ts;
    }
    if (
      e.name === "PipelineReporter" &&
      (e.ph === "b" || e.ph === "e") &&
      e.pid !== undefined &&
      typeof e.ts === "number"
    ) {
      const id = e.id ?? e.id2?.local ?? e.id2?.global;
      if (id === undefined) {
        throw new SanityFailure(
          `trace ${file}: a PipelineReporter event has no id, so begin and end events cannot be paired`,
        );
      }
      const key = `${e.pid}:${id}`;
      if (e.ph === "b") {
        const reporter = e.args?.frame_reporter as
          | { state?: string }
          | undefined;
        const state = reporter?.state ?? "UNKNOWN";
        const counts = stateCounts.get(e.pid) ?? {};
        counts[state] = (counts[state] ?? 0) + 1;
        stateCounts.set(e.pid, counts);
        openReporters.set(key, state);
      } else {
        const state = openReporters.get(key);
        openReporters.delete(key);
        if (state !== undefined && PRESENTED_STATES.has(state)) {
          const list = presentedTsByPid.get(e.pid) ?? [];
          list.push(e.ts);
          presentedTsByPid.set(e.pid, list);
        }
      }
    }
    if (
      e.name === "RunTask" &&
      e.ph === "X" &&
      e.pid !== undefined &&
      e.tid !== undefined &&
      typeof e.dur === "number"
    ) {
      runTaskThreads.add(`${e.pid}:${e.tid}`);
      if (e.dur >= PRESENTED_LONG_TASK_MS * 1000) {
        longTasks.push({ pid: e.pid, tid: e.tid, ms: e.dur / 1000 });
      }
    }
  }
  if (pageRendererPid === null || markTs === null) {
    throw new SanityFailure(
      `trace ${file}: the page renderer pid was not found (no ${markName} user-timing mark)`,
    );
  }
  const presented = presentedTsByPid.get(pageRendererPid) ?? [];
  const counts = stateCounts.get(pageRendererPid);
  if (!counts) {
    throw new SanityFailure(
      `trace ${file}: no PipelineReporter events on page renderer pid ${pageRendererPid}; presented frames cannot be counted`,
    );
  }
  presented.sort((a, b) => a - b);
  const intervalsMs: number[] = [];
  for (let i = 1; i < presented.length; i += 1) {
    intervalsMs.push(
      ((presented[i] as number) - (presented[i - 1] as number)) / 1000,
    );
  }
  const rendererPids = [...processNames]
    .filter(([, name]) => name === "Renderer")
    .map(([pid]) => pid);
  const screensPids = rendererPids.filter((pid) => pid !== pageRendererPid);
  const gpuPids = [...processNames]
    .filter(([, name]) => name === "GPU Process")
    .map(([pid]) => pid);
  const tasks: WindowStats["tasks"] = {
    pageMain: [],
    screens: [],
    gpuMain: [],
  };
  for (const task of longTasks) {
    const thread = threadNames.get(`${task.pid}:${task.tid}`);
    if (task.pid === pageRendererPid && thread === "CrRendererMain") {
      tasks.pageMain.push(task.ms);
    } else if (screensPids.includes(task.pid) && thread === "CrRendererMain") {
      tasks.screens.push(task.ms);
    } else if (gpuPids.includes(task.pid) && thread === "CrGpuMain") {
      tasks.gpuMain.push(task.ms);
    }
  }
  const threadSeen = (pid: number, thread: string) =>
    [...runTaskThreads].some(
      (key) => key.startsWith(`${pid}:`) && threadNames.get(key) === thread,
    );
  return {
    tracedMs: (maxTs - minTs) / 1000,
    pageMainSeen: threadSeen(pageRendererPid, "CrRendererMain"),
    gpuMainSeen: gpuPids.some((pid) => threadSeen(pid, "CrGpuMain")),
    pageRendererPid,
    intervalsMs,
    presentedAtPageMs: presented.map((ts) => (ts - markTs) / 1000 + markPageMs),
    presented: presented.length,
    dropped: counts.STATE_DROPPED ?? 0,
    noUpdate: counts.STATE_NO_UPDATE_DESIRED ?? 0,
    tasks,
    screensPids,
    gpuPids,
  };
}

const summarizeTasks = (
  found: boolean,
  pids: number[],
  windows: number[][],
): ProcessLongTasks => {
  if (!found) {
    return { found, pids, count: null, totalMs: null, worstMs: null };
  }
  const all = windows.flat();
  return {
    found,
    pids,
    count: all.length,
    totalMs: round(all.reduce((sum, ms) => sum + ms, 0)),
    worstMs: all.length ? round(Math.max(...all)) : 0,
  };
};

const OVERLAP_FREEZE_MS = 100;

export function mergePresented(
  windows: WindowStats[],
  inputBursts?: [number, number][],
): PresentedMetrics {
  if (!windows.length) {
    throw new SanityFailure(
      "--frame-trace: the action never opened a sampler window, so there is nothing to trace",
    );
  }
  const intervals = windows.flatMap((w) => w.intervalsMs).sort((a, b) => a - b);
  const presentedCount = windows.reduce((sum, w) => sum + w.presented, 0);
  if (!presentedCount || !intervals.length) {
    throw new SanityFailure(
      `--frame-trace: no presented frame intervals in ${windows.length} window(s); presented metrics cannot be computed`,
    );
  }
  const gpuPids = [...new Set(windows.flatMap((w) => w.gpuPids))];
  if (!gpuPids.length) {
    throw new SanityFailure("--frame-trace: no GPU process found in the trace");
  }
  const screensPids = [...new Set(windows.flatMap((w) => w.screensPids))];
  return {
    windows: windows.length,
    tracedMs: round(windows.reduce((sum, w) => sum + w.tracedMs, 0)),
    pageRendererPid: [...new Set(windows.map((w) => w.pageRendererPid))],
    pageRendererPidFound: true,
    presentedCount,
    droppedCount: windows.reduce((sum, w) => sum + w.dropped, 0),
    noUpdateDesiredCount: windows.reduce((sum, w) => sum + w.noUpdate, 0),
    presentedIntervalP50Ms: round(percentile(intervals, 0.5)),
    presentedIntervalP95Ms: round(percentile(intervals, 0.95)),
    presentedIntervalWorstMs: round(percentile(intervals, 1)),
    presentedGapsOver50Ms: intervals.filter((ms) => ms > 50).length,
    presentedGapsOver100Ms: intervals.filter((ms) => ms > 100).length,
    ...(inputBursts && {
      presentedGapsOver100MsDuringInput: windows.reduce((sum, w) => {
        let count = 0;
        for (let i = 1; i < w.presentedAtPageMs.length; i += 1) {
          const from = w.presentedAtPageMs[i - 1] as number;
          const to = w.presentedAtPageMs[i] as number;
          if (to - from <= 100) continue;
          if (
            inputBursts.some(
              ([s, e]) =>
                Math.min(to, e) - Math.max(from, s) > OVERLAP_FREEZE_MS,
            )
          ) {
            count += 1;
          }
        }
        return sum + count;
      }, 0),
    }),
    longTaskThresholdMs: PRESENTED_LONG_TASK_MS,
    longTasks: {
      pageMain: summarizeTasks(
        windows.every((w) => w.pageMainSeen),
        windows.map((w) => w.pageRendererPid),
        windows.map((w) => w.tasks.pageMain),
      ),
      screensProcess: summarizeTasks(
        screensPids.length > 0,
        screensPids,
        windows.map((w) => w.tasks.screens),
      ),
      gpuMain: summarizeTasks(
        windows.every((w) => w.gpuMainSeen),
        gpuPids,
        windows.map((w) => w.tasks.gpuMain),
      ),
    },
  };
}

export const removeTrace = (file: string) => rmSync(file, { force: true });
