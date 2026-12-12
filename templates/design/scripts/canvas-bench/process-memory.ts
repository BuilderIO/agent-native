import { execFile } from "node:child_process";
import { promisify } from "node:util";

import type { CDPSession, Page } from "@playwright/test";

import { round } from "./lib.ts";

const execFileAsync = promisify(execFile);
const MARK_PREFIX = "canvas-bench-mem-";
const FRAME_CONCURRENCY = 16;
const FOOTPRINT_CONCURRENCY = 8;
const NO_SEPARATE_SESSION = /separate CDP session/;
const MB = 1024 * 1024;

export type ProcessGroup = {
  found: boolean;
  reason?: string;
  pids: number[];
  rssMb: number | null;
  footprintMb: number | null;
  footprintReason?: string;
};
export type ProcessRow = {
  pid: number;
  type: string;
  role: "browser" | "page" | "screens" | "gpu" | "other";
  rssMb: number | null;
  footprintMb: number | null;
  footprintReason?: string;
};
export type FrameHeap = {
  url: string;
  pid: number | null;
  jsHeapUsedMb: number;
  jsHeapTotalMb: number;
};
export type ProcessMemory = {
  page: ProcessGroup;
  screens: ProcessGroup;
  gpu: ProcessGroup;
  browser: ProcessGroup;
  total: ProcessGroup;
  processes: ProcessRow[];
  pageJsHeapUsedMb: number | null;
  pageJsHeapReason?: string;
  screensJsHeapUsedMb: number | null;
  screensJsHeapReason?: string;
  frames: {
    total: number;
    outOfProcess: number;
    inProcess: number;
    unreadable: string[];
  };
  frameHeaps: FrameHeap[];
};

type TraceEvent = { name?: string; pid?: number };

const unreadable = (reason: string): ProcessGroup => ({
  found: false,
  reason,
  pids: [],
  rssMb: null,
  footprintMb: null,
});

const reasonOf = (error: unknown) =>
  (error instanceof Error ? error.message : String(error)).slice(0, 200);

async function mapBounded<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = [];
  for (let i = 0; i < items.length; i += limit) {
    results.push(
      ...(await Promise.all(
        items.slice(i, i + limit).map((item, j) => fn(item, i + j)),
      )),
    );
  }
  return results;
}

const parseRss = (stdout: string) => {
  const rss = new Map<number, number>();
  for (const line of stdout.split("\n")) {
    const match = /^(\d+)\s+(\d+)$/.exec(line.trim());
    if (match) rss.set(Number(match[1]), Number(match[2]));
  }
  return rss;
};

async function readRssKb(
  pids: number[],
): Promise<{ rss: Map<number, number>; error?: string }> {
  try {
    const { stdout } = await execFileAsync("ps", [
      "-o",
      "pid=,rss=",
      "-p",
      pids.join(","),
    ]);
    return { rss: parseRss(stdout) };
  } catch (error) {
    const stdout = (error as { stdout?: unknown }).stdout;
    const rss = typeof stdout === "string" ? parseRss(stdout) : new Map();
    return rss.size ? { rss } : { rss, error: `ps failed: ${reasonOf(error)}` };
  }
}

type Footprint = { bytes: number } | { bytes: null; reason: string };

async function readFootprint(pid: number): Promise<Footprint> {
  if (process.platform !== "darwin") {
    return { bytes: null, reason: "footprint is macOS-only" };
  }
  let stdout: string;
  try {
    ({ stdout } = await execFileAsync("footprint", [
      "-f",
      "bytes",
      "--noCategories",
      "-p",
      String(pid),
    ]));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      bytes: null,
      reason: `footprint failed: ${message.slice(0, 200)}`,
    };
  }
  const match = /phys_footprint:\s+(\d+)/.exec(stdout);
  return match
    ? { bytes: Number(match[1]) }
    : { bytes: null, reason: "footprint output has no phys_footprint line" };
}

async function readTrace(session: CDPSession): Promise<TraceEvent[]> {
  const complete = new Promise<string>((resolve, reject) => {
    session.once("Tracing.tracingComplete", (event) =>
      event.stream
        ? resolve(event.stream)
        : reject(new Error("Tracing.tracingComplete had no stream")),
    );
  });
  await session.send("Tracing.end");
  const handle = await complete;
  let text = "";
  for (;;) {
    const chunk = await session.send("IO.read", { handle, size: 1 << 20 });
    text += chunk.data;
    if (chunk.eof) break;
  }
  await session.send("IO.close", { handle });
  const parsed = JSON.parse(text) as
    | TraceEvent[]
    | { traceEvents: TraceEvent[] };
  return Array.isArray(parsed) ? parsed : parsed.traceEvents;
}

const heapOf = async (session: CDPSession) => {
  await session.send("Performance.enable");
  const { metrics } = await session.send("Performance.getMetrics");
  const value = (name: string) => {
    const metric = metrics.find((m) => m.name === name);
    if (!metric) throw new Error(`Performance.getMetrics has no ${name}`);
    return round(metric.value / MB);
  };
  return {
    jsHeapUsedMb: value("JSHeapUsedSize"),
    jsHeapTotalMb: value("JSHeapTotalSize"),
  };
};

export const memoryExtra = (memory: ProcessMemory) => ({
  pageHeapUsedMb: memory.pageJsHeapUsedMb,
  screensHeapUsedMb: memory.screensJsHeapUsedMb,
  pageRssMb: memory.page.rssMb,
  screensRssMb: memory.screens.rssMb,
  gpuRssMb: memory.gpu.rssMb,
  browserRssMb: memory.browser.rssMb,
  totalRssMb: memory.total.rssMb,
  pageFootprintMb: memory.page.footprintMb,
  screensFootprintMb: memory.screens.footprintMb,
  gpuFootprintMb: memory.gpu.footprintMb,
  browserFootprintMb: memory.browser.footprintMb,
  totalFootprintMb: memory.total.footprintMb,
  memory,
});

const unreadableMemory = (reason: string): ProcessMemory => ({
  page: unreadable(reason),
  screens: unreadable(reason),
  gpu: unreadable(reason),
  browser: unreadable(reason),
  total: unreadable(reason),
  processes: [],
  pageJsHeapUsedMb: null,
  pageJsHeapReason: reason,
  screensJsHeapUsedMb: null,
  screensJsHeapReason: reason,
  frames: { total: 0, outOfProcess: 0, inProcess: 0, unreadable: [] },
  frameHeaps: [],
});

export async function collectProcessMemory(page: Page): Promise<ProcessMemory> {
  const browser = page.context().browser();
  if (!browser) return unreadableMemory("page has no browser to read from");
  let browserSession: CDPSession;
  try {
    browserSession = await browser.newBrowserCDPSession();
  } catch (error) {
    return unreadableMemory(`browser CDP session failed: ${reasonOf(error)}`);
  }
  const sessions: CDPSession[] = [];
  try {
    let traceError: string | null = null;
    try {
      await browserSession.send("Tracing.start", {
        transferMode: "ReturnAsStream",
        traceConfig: { includedCategories: ["blink.user_timing"] },
      });
    } catch (error) {
      traceError = `trace start failed: ${reasonOf(error)}`;
    }
    let pageHeap: Awaited<ReturnType<typeof heapOf>> | null = null;
    let pageHeapError: string | null = null;
    try {
      const pageSession = await page.context().newCDPSession(page);
      sessions.push(pageSession);
      await page.evaluate(
        (name) => performance.mark(name),
        `${MARK_PREFIX}page`,
      );
      pageHeap = await heapOf(pageSession);
    } catch (error) {
      pageHeapError = `page heap unreadable: ${reasonOf(error)}`;
    }

    const frames = page.frames().filter((frame) => frame !== page.mainFrame());
    const frameInfo = {
      total: frames.length,
      outOfProcess: 0,
      inProcess: 0,
      unreadable: [] as string[],
    };
    const heaps: (FrameHeap & { mark: string })[] = [];
    const inspect = async (frame: (typeof frames)[number], index: number) => {
      let session: CDPSession;
      try {
        session = await page.context().newCDPSession(frame);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (NO_SEPARATE_SESSION.test(message)) {
          frameInfo.inProcess += 1;
        } else if (frameInfo.unreadable.length < 5) {
          frameInfo.unreadable.push(message.slice(0, 200));
        }
        return;
      }
      sessions.push(session);
      try {
        const mark = `${MARK_PREFIX}screen-${index}`;
        await session.send("Runtime.evaluate", {
          expression: `performance.mark(${JSON.stringify(mark)}), 0`,
        });
        heaps.push({
          url: frame.url().slice(0, 60),
          pid: null,
          mark,
          ...(await heapOf(session)),
        });
        frameInfo.outOfProcess += 1;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (frameInfo.unreadable.length < 5) {
          frameInfo.unreadable.push(message.slice(0, 200));
        }
      }
    };
    await mapBounded(frames, FRAME_CONCURRENCY, inspect);

    const markPid = new Map<string, number>();
    if (!traceError) {
      try {
        for (const event of await readTrace(browserSession)) {
          if (event.name?.startsWith(MARK_PREFIX) && event.pid !== undefined) {
            markPid.set(event.name, event.pid);
          }
        }
      } catch (error) {
        traceError = `trace unreadable: ${reasonOf(error)}`;
      }
    }
    const pagePid = markPid.get(`${MARK_PREFIX}page`) ?? null;
    for (const heap of heaps) heap.pid = markPid.get(heap.mark) ?? null;
    const screensPids = [
      ...new Set(
        heaps.flatMap((h) =>
          h.pid !== null && h.pid !== pagePid ? [h.pid] : [],
        ),
      ),
    ];

    let processInfo: { id: number; type: string }[] = [];
    let processError: string | null = null;
    try {
      ({ processInfo } = await browserSession.send(
        "SystemInfo.getProcessInfo",
      ));
    } catch (error) {
      processError = `process list unreadable: ${reasonOf(error)}`;
    }
    const { rss, error: rssError } = processInfo.length
      ? await readRssKb(processInfo.map((p) => p.id))
      : { rss: new Map<number, number>() };
    const footprint = new Map(
      await mapBounded(
        processInfo,
        FOOTPRINT_CONCURRENCY,
        async (p) => [p.id, await readFootprint(p.id)] as const,
      ),
    );
    const processes: ProcessRow[] = processInfo.map((p) => {
      const kb = rss.get(p.id);
      const fp = footprint.get(p.id);
      const role: ProcessRow["role"] =
        p.type === "browser"
          ? "browser"
          : p.type === "GPU"
            ? "gpu"
            : p.id === pagePid
              ? "page"
              : screensPids.includes(p.id)
                ? "screens"
                : "other";
      return {
        pid: p.id,
        type: p.type,
        role,
        rssMb: kb === undefined ? null : round(kb / 1024),
        footprintMb:
          fp?.bytes === undefined || fp.bytes === null
            ? null
            : round(fp.bytes / MB),
        ...(fp && fp.bytes === null ? { footprintReason: fp.reason } : {}),
      };
    });

    const group = (
      rows: ProcessRow[],
      missing: string | null,
      expected: number[] = [],
    ): ProcessGroup => {
      if (missing) return unreadable(missing);
      if (processError) return unreadable(processError);
      if (!rows.length) return unreadable("no process of this kind listed");
      if (expected.some((pid) => !rows.some((r) => r.pid === pid))) {
        return unreadable("a pid from the trace is not in the process list");
      }
      const sum = (pick: (r: ProcessRow) => number | null) => {
        const values = rows.map(pick);
        return values.some((v) => v === null)
          ? null
          : round(values.reduce<number>((a, v) => a + (v ?? 0), 0));
      };
      const rssMb = sum((r) => r.rssMb);
      const footprintMb = sum((r) => r.footprintMb);
      const footprintReason = rows.find(
        (r) => r.footprintReason,
      )?.footprintReason;
      return {
        found: rssMb !== null,
        ...(rssMb === null
          ? { reason: rssError ?? "ps did not report rss for every pid" }
          : {}),
        pids: rows.map((r) => r.pid),
        rssMb,
        footprintMb,
        ...(footprintMb === null && footprintReason ? { footprintReason } : {}),
      };
    };
    const ofRole = (role: ProcessRow["role"]) =>
      processes.filter((p) => p.role === role);
    const screensMissing = frameInfo.unreadable.length
      ? `frame sessions failed: ${frameInfo.unreadable[0]}`
      : traceError && heaps.length
        ? traceError
        : screensPids.length
          ? null
          : frameInfo.total === 0
            ? "no screen iframes in the page"
            : heaps.length
              ? `${heaps.length} out-of-process screen frames were read, but none of their marks resolved to a separate renderer in the trace`
              : `all ${frameInfo.inProcess} screen iframes share the page renderer (same-origin live editors are not isolated), so their memory is in page, not screens`;
    const unknownPid = heaps.filter((h) => h.pid === null).length;
    const heapByRenderer = new Map<number, number>();
    for (const h of heaps) {
      if (h.pid === null || h.pid === pagePid) continue;
      heapByRenderer.set(
        h.pid,
        Math.max(heapByRenderer.get(h.pid) ?? 0, h.jsHeapUsedMb),
      );
    }
    const screensHeap =
      heaps.length && !unknownPid
        ? round([...heapByRenderer.values()].reduce((a, b) => a + b, 0))
        : null;
    const screensHeapReason = unknownPid
      ? (traceError ??
        `${unknownPid} of ${heaps.length} screen frames have no renderer pid in the trace`)
      : undefined;

    return {
      page: group(
        ofRole("page"),
        pagePid === null
          ? (traceError ?? "page renderer mark not found in trace")
          : null,
        pagePid === null ? [] : [pagePid],
      ),
      screens: group(ofRole("screens"), screensMissing, screensPids),
      gpu: group(ofRole("gpu"), null),
      browser: group(ofRole("browser"), null),
      total: group(
        processes.filter((p) => !p.type.startsWith("tracing.")),
        null,
      ),
      processes,
      pageJsHeapUsedMb: pageHeap?.jsHeapUsedMb ?? null,
      ...(pageHeapError ? { pageJsHeapReason: pageHeapError } : {}),
      screensJsHeapUsedMb: screensHeap,
      ...(screensHeapReason ? { screensJsHeapReason: screensHeapReason } : {}),
      frames: frameInfo,
      frameHeaps: heaps.map(({ mark: _mark, ...rest }) => rest),
    };
  } finally {
    await browserSession.send("Tracing.end").catch(() => {});
    for (const session of sessions) await session.detach().catch(() => {});
    await browserSession.detach().catch(() => {});
  }
}
