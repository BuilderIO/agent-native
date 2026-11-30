// Drives a fixed editing session on a seeded stress board in Chromium and
// checks heap, blanked screens and the live-editor pool against
// runtime-budget.json. Exit 0 within budget, 1 over budget, 2 when a step did
// not take effect.
import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { chromium, errors, type CDPSession, type Page } from "@playwright/test";

import {
  readStableZoomUntilAvailable,
  type ZoomSnapshot,
} from "./runtime-budget-zoom.ts";

type BudgetFile = {
  copies: number;
  iterations: number;
  gates: Record<string, { max: number; why: string }>;
  reported: string[];
};

let seededDesignId: string | undefined;
async function deleteSeededDesign() {
  if (!seededDesignId) return;
  const id = seededDesignId;
  seededDesignId = undefined;
  await postAction("delete-design", { id });
}
// A throw outside a measured step means the session never ran, not that it was over budget.
process.on("uncaughtException", async (error) => {
  console.error(error);
  await deleteSeededDesign().catch(() => {});
  process.exit(2);
});
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, async () => {
    await deleteSeededDesign().catch(() => {});
    process.exit(2);
  });
}

const { values } = parseArgs({
  options: {
    "base-url": { type: "string" },
    design: { type: "string" },
    out: { type: "string" },
    summary: { type: "string" },
    profile: { type: "string" },
    headed: { type: "boolean", default: false },
    channel: { type: "string", default: "chromium" },
  },
});
const baseUrl = values["base-url"]?.replace(/\/$/, "");
if (!baseUrl) {
  throw new Error(
    "--base-url is required; point it at a production build started with AUTH_DISABLED=1",
  );
}
const designRoot = fileURLToPath(new URL("..", import.meta.url));
const budgets = JSON.parse(
  readFileSync(new URL("./runtime-budget.json", import.meta.url), "utf8"),
) as BudgetFile;

function seedDesign(url: string): string {
  const args = [
    "exec",
    "tsx",
    "e2e/fixtures/seed-perf-stress-design.ts",
    "--base-url",
    url,
    "--copies",
    String(budgets.copies),
    "--title",
    "Runtime budget",
  ];
  // pnpm is a pnpm.cmd shim on Windows, which Node starts only through a
  // shell. Quote each argument there so the title stays one argument. cmd.exe
  // still expands %NAME% inside quotes, can't escape a quote and ends a line at
  // a line break, so refuse those.
  const windows = process.platform === "win32";
  const unsafe = windows ? args.find((arg) => /["%\r\n]/.test(arg)) : undefined;
  if (unsafe !== undefined) {
    throw new Error(
      `cmd.exe would change ${JSON.stringify(unsafe)}: pass a --base-url without a quote, percent sign or line break on Windows.`,
    );
  }
  const output = execFileSync(
    windows ? ["pnpm", ...args].map((arg) => `"${arg}"`).join(" ") : "pnpm",
    windows ? [] : args,
    { cwd: designRoot, encoding: "utf8", shell: windows },
  );
  const id = /^design (\S+) /m.exec(output)?.[1];
  if (!id) throw new Error(`seeding printed no design id:\n${output}`);
  return id;
}

async function postAction(name: string, input: unknown): Promise<unknown> {
  const response = await fetch(`${baseUrl}/_agent-native/actions/${name}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Agent-Native-CSRF": "1",
    },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new Error(
      `${name} failed: ${response.status} ${await response.text()}`,
    );
  }
  return response.json();
}

if (!values.design) seededDesignId = seedDesign(baseUrl);
const designId = values.design ?? seededDesignId!;
const sessionStartedAt = Date.now();

const browser = await chromium.launch({
  channel: values.channel,
  headless: !values.headed,
});
const browserVersion = browser.version();
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  deviceScaleFactor: 2,
});
const page = await context.newPage();

const sourceActionPath = "/_agent-native/actions/get-design";
function sourceRequestId(method: string, url: string): string | null {
  if (method !== "GET") return null;
  const targetUrl = new URL(url);
  return targetUrl.origin === new URL(baseUrl!).origin &&
    targetUrl.pathname === sourceActionPath &&
    targetUrl.searchParams.get("id") === designId
    ? targetUrl.searchParams.get("fileId")
    : null;
}

const requestsByFile = new Map<string, number>();
const sourceResponses = new Map<number, number>();
let sourceRequestsFailed = 0;
let sourceRequestsFinished = 0;
page.on("request", (request) => {
  const id = sourceRequestId(request.method(), request.url());
  if (id) requestsByFile.set(id, (requestsByFile.get(id) ?? 0) + 1);
});
page.on("response", (response) => {
  if (!sourceRequestId(response.request().method(), response.url())) return;
  const status = response.status();
  sourceResponses.set(status, (sourceResponses.get(status) ?? 0) + 1);
});
page.on("requestfailed", (request) => {
  if (sourceRequestId(request.method(), request.url())) sourceRequestsFailed++;
});
page.on("requestfinished", (request) => {
  if (sourceRequestId(request.method(), request.url()))
    sourceRequestsFinished++;
});
await page.addInitScript("globalThis.__name = (fn) => fn;");
await page.addInitScript(() => {
  const w = window as unknown as Record<string, unknown> & {
    __budget: {
      longFrames: { at: number; duration: number }[];
      refreshes: {
        at: number;
        screen: string;
        from: string;
        to: string;
        previous: object;
        next: object;
      }[];
      liveInserts: number[];
      previewRemounts: number[];
      selectionEvents: {
        at: number;
        screen: string;
        sourceId: string;
        tagName: string;
      }[];
    };
  };
  w.__budget = {
    longFrames: [],
    refreshes: [],
    liveInserts: [],
    previewRemounts: [],
    selectionEvents: [],
  };
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      w.__budget.longFrames.push({
        at: entry.startTime,
        duration: entry.duration,
      });
    }
  }).observe({ type: "long-animation-frame", buffered: true });

  const isLive = (frame: Element) =>
    frame.hasAttribute("data-design-preview-iframe");
  const isStatic = (frame: Element) =>
    frame.hasAttribute("data-screen-static-preview");
  const previewedScreens = new Set<string>();
  document.addEventListener(
    "load",
    (event) => {
      if (event.target instanceof HTMLIFrameElement) {
        event.target.setAttribute("data-budget-loaded", "");
      }
    },
    true,
  );
  // An editor draws as its document parses and says so with this message;
  // its load event waits for images and fonts as well.
  addEventListener("message", (event) => {
    if (event.data?.type === "agent-native:editor-chrome-ready") {
      for (const frame of document.querySelectorAll(
        "iframe[data-design-preview-iframe]",
      )) {
        if ((frame as HTMLIFrameElement).contentWindow === event.source) {
          frame.setAttribute("data-budget-loaded", "");
        }
      }
      return;
    }
    if (event.data?.type !== "element-select") return;
    for (const frame of document.querySelectorAll(
      "iframe[data-design-preview-iframe]",
    )) {
      if ((frame as HTMLIFrameElement).contentWindow !== event.source) continue;
      const payload = event.data.payload as
        | { sourceId?: unknown; tagName?: unknown }
        | undefined;
      const title = frame
        .closest("[data-screen-shell]")
        ?.querySelector("[data-frame-title]")
        ?.getAttribute("title");
      w.__budget.selectionEvents.push({
        at: performance.now(),
        screen: title ?? "",
        sourceId: typeof payload?.sourceId === "string" ? payload.sourceId : "",
        tagName: typeof payload?.tagName === "string" ? payload.tagName : "",
      });
      break;
    }
  });
  addEventListener("DOMContentLoaded", () => {
    new MutationObserver((records) => {
      for (const record of records) {
        // A new srcdoc reloads the same element, which blanks it like a swap does.
        if (record.type === "attributes") {
          (record.target as Element).removeAttribute("data-budget-loaded");
          continue;
        }
        for (const node of record.addedNodes) {
          if (!(node instanceof Element)) continue;
          const frames =
            node instanceof HTMLIFrameElement
              ? [node]
              : [...node.querySelectorAll("iframe")];
          for (const frame of frames) {
            if (isLive(frame)) w.__budget.liveInserts.push(performance.now());
            const screenId = frame.getAttribute("data-screen-iframe-id");
            if (!isStatic(frame) || !screenId) continue;
            if (previewedScreens.has(screenId)) {
              w.__budget.previewRemounts.push(performance.now());
            }
            previewedScreens.add(screenId);
          }
        }
      }
    }).observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["srcdoc", "src"],
    });
  });

  // A refresh is a visible screen that was showing a loaded document and no
  // longer is: the blank a user sees while one view of it replaces another.
  const showing = new Map<string, { kind: string; state: object }>();
  const kindOf = (frame: Element) => (isLive(frame) ? "editor" : "preview");
  setInterval(() => {
    const surface = document
      .querySelector("[data-multi-screen-canvas-surface]")
      ?.getBoundingClientRect();
    for (const shell of document.querySelectorAll(
      "[data-screen-shell][data-frame-id]",
    )) {
      const id = shell.getAttribute("data-frame-id")!;
      const content = shell.querySelector("[data-screen-content]");
      const rect = content?.getBoundingClientRect();
      const visible =
        rect !== undefined &&
        rect.width > 24 &&
        rect.right > 0 &&
        rect.bottom > 0 &&
        rect.left < innerWidth &&
        rect.top < innerHeight;
      if (!visible) {
        showing.delete(id);
        continue;
      }
      const frames = [...content!.querySelectorAll("iframe")].filter(
        (frame) => isLive(frame) || isStatic(frame),
      );
      const loaded = frames.filter((frame) =>
        frame.hasAttribute("data-budget-loaded"),
      );
      const state = {
        sourceId: id,
        at: performance.now(),
        filename: content!.getAttribute("data-qa-preview-filename"),
        sourceState: content!.getAttribute("data-qa-source-state"),
        cullTier: content!.getAttribute("data-cull-tier"),
        iframeAdmitted: content!.getAttribute("data-qa-iframe-admitted"),
        editorNode: content!.getAttribute("data-qa-editor-node"),
        previewSelected: content!.getAttribute("data-qa-preview-selected"),
        handoff: content!.getAttribute("data-qa-preview-handoff"),
        parseAwaited: content!.getAttribute("data-qa-preview-parse-awaited"),
        loadingSource: Boolean(content!.querySelector("[data-source-loading]")),
        paintSuppressed: shell.hasAttribute("data-screen-paint-suppressed"),
        inCanvas: Boolean(
          surface &&
          rect &&
          rect.right > surface.left &&
          rect.bottom > surface.top &&
          rect.left < surface.right &&
          rect.top < surface.bottom,
        ),
        frames: frames.map(kindOf),
        allIframes: content!.querySelectorAll("iframe").length,
      };
      const was = showing.get(id);
      if (
        was &&
        loaded.length &&
        state.inCanvas &&
        state.loadingSource === false &&
        (state.sourceState === "loading" ||
          state.sourceState === "unloaded" ||
          state.sourceState === "deferred") &&
        content?.hasAttribute("data-qa-retained-source") &&
        (!("sourceState" in was.state) ||
          was.state.sourceState !== state.sourceState)
      ) {
        performance.mark("qa-source-cache-transition", {
          detail: { id, reason: "visible-retained-preview", ...state },
        });
      }
      if (loaded.length) {
        showing.set(id, { kind: loaded.map(kindOf).join("+"), state });
      } else if (was !== undefined) {
        showing.delete(id);
        w.__budget.refreshes.push({
          at: performance.now(),
          screen:
            shell.querySelector("[data-frame-title]")?.getAttribute("title") ??
            id,
          from: was.kind,
          previous: was.state,
          next: state,
          to: frames.length
            ? `${frames.map(kindOf).join("+")} loading`
            : content!.querySelector("[data-screen-placeholder]")
              ? "placeholder"
              : "nothing",
        });
      }
    }
  }, 50);
});

for (const key of ["design-selection", "navigation"]) {
  await page.request.delete(
    `${baseUrl}/_agent-native/application-state/${key}`,
    { headers: { "X-Agent-Native-CSRF": "1" } },
  );
}
const cdp = await context.newCDPSession(page);
await cdp.send("HeapProfiler.enable");

const metrics: Record<string, number> = {};
const failedSteps: string[] = [];

const loadStartedAt = Date.now();
await page.goto(`${baseUrl}/design/${designId}`, {
  waitUntil: "domcontentloaded",
});
await page
  .getByRole("button", { name: "Move", exact: true })
  .waitFor({ timeout: 180_000 });
metrics.editorVisibleMs = Date.now() - loadStartedAt;
await page.waitForTimeout(8000);

type RendererMemory = {
  editorHeapMB: number;
  totalHeapMB: number;
  editorDocuments: number;
  totalDocuments: number;
  processes: number;
};
// The editor's renderer holds the page and its same-origin live editors;
// out-of-process frames (the static previews) add renderers of their own.
function isDetachedTargetError(error: unknown): boolean {
  const text = String(error);
  return (
    text.includes("Target page, context or browser has been closed") ||
    text.includes("Target closed") ||
    text.includes("Session closed") ||
    text.includes("does not have a separate CDP session")
  );
}

async function readSessionMemory(
  session: CDPSession,
): Promise<{ heapMB: number; documents: number }> {
  await session.send("HeapProfiler.collectGarbage");
  const { usedSize } = await session.send("Runtime.getHeapUsage");
  const { documents } = await session.send("Memory.getDOMCounters");
  return { heapMB: usedSize / 1e6, documents };
}

async function readRendererMemory(): Promise<RendererMemory> {
  const frameSessions: CDPSession[] = [];
  for (const frame of page.frames()) {
    if (frame === page.mainFrame()) continue;
    try {
      frameSessions.push(await context.newCDPSession(frame));
    } catch (error) {
      if (!isDetachedTargetError(error)) {
        throw error;
      }
    }
  }
  // Chrome puts every sandboxed preview of a site in one renderer, so many
  // frame sessions report the same isolate; count each isolate once.
  try {
    const sessionByIsolate = new Map<string, CDPSession>();
    const mainIsolate = await cdp.send("Runtime.getIsolateId");
    sessionByIsolate.set(mainIsolate.id, cdp);
    for (const session of frameSessions) {
      try {
        const { id } = await session.send("Runtime.getIsolateId");
        if (!sessionByIsolate.has(id)) sessionByIsolate.set(id, session);
      } catch (error) {
        if (!isDetachedTargetError(error)) throw error;
      }
    }
    const editorProcess = await readSessionMemory(cdp);
    const perProcess = [editorProcess];
    for (const session of sessionByIsolate.values()) {
      if (session === cdp) continue;
      try {
        perProcess.push(await readSessionMemory(session));
      } catch (error) {
        if (!isDetachedTargetError(error)) throw error;
      }
    }
    return {
      editorHeapMB: editorProcess.heapMB,
      totalHeapMB: perProcess.reduce((sum, p) => sum + p.heapMB, 0),
      editorDocuments: editorProcess.documents,
      totalDocuments: perProcess.reduce((sum, p) => sum + p.documents, 0),
      processes: perProcess.length,
    };
  } finally {
    await Promise.all(
      frameSessions.map((session) =>
        session.detach().catch((error) => {
          if (!isDetachedTargetError(error)) throw error;
        }),
      ),
    );
  }
}
const now = () => page.evaluate(() => performance.now());
function countSince(field: "liveInserts" | "previewRemounts", since: number) {
  return page.evaluate(
    ([name, t]) =>
      (
        (window as unknown as Record<string, Record<string, number[]>>)
          .__budget[name] ?? []
      ).filter((at) => at >= t).length,
    [field, since] as const,
  );
}
function worstFrameSince(since: number) {
  return page.evaluate(
    (t) =>
      Math.max(
        0,
        ...(
          window as unknown as {
            __budget: { longFrames: { at: number; duration: number }[] };
          }
        ).__budget.longFrames
          .filter((frame) => frame.at >= t)
          .map((frame) => frame.duration),
      ),
    since,
  );
}

const zoomCoverage: { target: number; eligible: number; loaded: number }[] = [];

async function sampleZoomCoverage(target: number) {
  const counts = await page.evaluate(() => {
    const bounds = document
      .querySelector("[data-multi-screen-canvas-surface]")
      ?.getBoundingClientRect();
    if (!bounds)
      throw new Error("Canvas surface unavailable for coverage sampling");
    let eligible = 0;
    let loaded = 0;
    for (const content of document.querySelectorAll(
      "[data-screen-shell][data-frame-id]:not([data-screen-paint-suppressed]) [data-screen-content]",
    )) {
      const rect = content.getBoundingClientRect();
      if (
        rect.width <= 24 ||
        rect.right <= bounds.left ||
        rect.bottom <= bounds.top ||
        rect.left >= bounds.right ||
        rect.top >= bounds.bottom
      )
        continue;
      eligible++;
      if (content.querySelector("iframe[data-budget-loaded]")) loaded++;
    }
    return { eligible, loaded };
  });
  zoomCoverage.push({ target, ...counts });
}

async function zoomTo(target: number): Promise<boolean> {
  const startedAt = Date.now();
  const deadline = startedAt + 10_000;
  const remainingTimeout = () => Math.max(1, deadline - Date.now());
  // This benchmark measures camera-driven rendering and preview churn; wheel
  // forwarding is covered by interaction-pan-zoom-mouse.spec.ts.
  const readout = page.getByRole("button", { name: /^\d+%$/ }).first();
  const readZoomSnapshot = (): Promise<ZoomSnapshot> =>
    page.evaluate(() => {
      const rawZoom = new URLSearchParams(location.search).get("zoom");
      const routeZoom = rawZoom === null ? Number.NaN : Number(rawZoom);
      const transform =
        document.querySelector<HTMLElement>("[data-multi-screen-canvas-world]")
          ?.style.transform ?? "";
      const scaleMatch = /scale\(([0-9.]+)\)/.exec(transform);
      const zoomButton = [...document.querySelectorAll("button")].find(
        (button) =>
          button.getClientRects().length > 0 &&
          /^\d+%$/.test(button.textContent?.trim() ?? ""),
      );
      const labelMatch = /^(\d+)%$/.exec(zoomButton?.textContent?.trim() ?? "");
      return {
        routeZoom:
          Number.isFinite(routeZoom) && routeZoom > 0 ? routeZoom : null,
        canvasScale: scaleMatch ? Number(scaleMatch[1]) * 100 : null,
        labelZoom: labelMatch ? Number(labelMatch[1]) : null,
      };
    });
  let lastStartingSnapshot: ZoomSnapshot | null = null;
  const startingSnapshot = await readStableZoomUntilAvailable(
    async () => {
      lastStartingSnapshot = await readZoomSnapshot();
      return lastStartingSnapshot;
    },
    (ms) => page.waitForTimeout(ms),
    deadline,
    () => cdp.send("Runtime.terminateExecution"),
  );
  if (startingSnapshot === null) {
    console.log(
      `  zoom ${target}% had no stable starting state: ${JSON.stringify(lastStartingSnapshot)}`,
    );
    return false;
  }
  await readout.click({ timeout: remainingTimeout() });
  const zoomInput = page.getByRole("textbox", { name: "Zoom percentage" });
  await zoomInput.fill(`${target}%`, { timeout: remainingTimeout() });
  await zoomInput.press("Enter", { timeout: remainingTimeout() });
  let lastEndingSnapshot: ZoomSnapshot | null = null;
  // Overview scale depends on active-frame geometry, which may settle after
  // the route zoom changes. Verify the requested route/readout and let the
  // transform settle instead of projecting its scale from the previous view.
  const actual = await readStableZoomUntilAvailable(
    async () => {
      const snapshot = await readZoomSnapshot();
      lastEndingSnapshot = snapshot;
      return snapshot;
    },
    (ms) => page.waitForTimeout(ms),
    deadline,
    () => cdp.send("Runtime.terminateExecution"),
    {
      matches: (snapshot) =>
        snapshot.routeZoom === target && snapshot.labelZoom === target,
    },
  );
  const arrived = actual !== null;
  if (arrived) await sampleZoomCoverage(target);
  if (!arrived) {
    console.log(
      `  zoom ${target}% did not settle after ${Date.now() - startedAt}ms: start=${JSON.stringify(startingSnapshot)} final=${JSON.stringify(lastEndingSnapshot)}`,
    );
  }
  return arrived;
}

async function until(check: () => Promise<boolean>, timeoutMs = 30_000) {
  const giveUpAt = Date.now() + timeoutMs;
  while (Date.now() < giveUpAt) {
    if (await check()) return true;
    await page.waitForTimeout(250);
  }
  return false;
}

async function panToViewportCenter(locator: ReturnType<Page["locator"]>) {
  const viewport = page.viewportSize();
  if (!viewport) throw new Error("browser viewport is unavailable");
  let lastBox = await settledBox(locator);
  const readCamera = () =>
    page.evaluate(() => {
      const transform = document.querySelector<HTMLElement>(
        "[data-multi-screen-canvas-world]",
      )?.style.transform;
      if (!transform) return null;
      const matrix = new DOMMatrixReadOnly(transform);
      return { x: matrix.m41, y: matrix.m42, scale: matrix.a };
    });
  let lastCamera = await readCamera();
  if (!lastCamera) throw new Error("canvas camera is unavailable before pan");
  let wheelCalls = 0;
  let missingHeadingSince: number | null = null;
  let missingCameraSince: number | null = null;
  let lastHeadingReadFailure: string | null = null;
  const readHeadingBox = async () => {
    let box = null;
    try {
      box = await locator.boundingBox({ timeout: 500 });
      lastHeadingReadFailure = box ? null : "heading has no layout box";
    } catch (error) {
      if (!(error instanceof errors.TimeoutError)) throw error;
      lastHeadingReadFailure = error.message.split("\n")[0] ?? error.message;
    }
    return box;
  };

  while (wheelCalls < 96) {
    const [box, camera] = await Promise.all([readHeadingBox(), readCamera()]);
    if (!camera) {
      missingCameraSince ??= Date.now();
      if (Date.now() - missingCameraSince > 10_000) {
        throw new Error("canvas camera did not remount during pan");
      }
      await page.waitForTimeout(100);
      continue;
    }
    missingCameraSince = null;
    if (!box && Math.abs(camera.scale - lastCamera.scale) > 0.0001) {
      throw new Error(
        "canvas zoom changed while the selected editor was unavailable",
      );
    }
    const targetBox = box ?? {
      ...lastBox,
      x: lastBox.x + camera.x - lastCamera.x,
      y: lastBox.y + camera.y - lastCamera.y,
    };
    if (box) {
      lastBox = box;
      lastCamera = camera;
      missingHeadingSince = null;
    }
    if (
      targetBox.y >= 120 &&
      targetBox.y + targetBox.height <= viewport.height - 120
    ) {
      if (!box) {
        missingHeadingSince ??= Date.now();
        if (Date.now() - missingHeadingSince > 10_000) {
          throw new Error(
            `selected screen editor did not remount inside the viewport; last heading read: ${lastHeadingReadFailure}`,
          );
        }
        await page.waitForTimeout(100);
        continue;
      }
      return;
    }

    const centerY = viewport.height / 2;
    await page.mouse.move(viewport.width / 2, centerY);
    await page.mouse.wheel(
      0,
      targetBox.y + targetBox.height / 2 < centerY ? -120 : 120,
    );
    wheelCalls += 1;
    await page.waitForTimeout(30);
  }

  const finalView = await page
    .evaluate(() => {
      const world = document.querySelector<HTMLElement>(
        "[data-multi-screen-canvas-world]",
      );
      const hit = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
      return {
        cameraTransform: world?.style.transform ?? null,
        centerHitTag: hit?.tagName ?? null,
        centerHitTestId: hit?.getAttribute("data-testid") ?? null,
        centerHitInCanvas: Boolean(
          hit?.closest("[data-multi-screen-canvas-surface]"),
        ),
        centerHitInScreen: Boolean(hit?.closest("[data-screen-shell]")),
      };
    })
    .catch((error) => ({ cameraReadError: String(error) }));
  console.log(
    `  pan final state: ${JSON.stringify({ lastBox, ...finalView })}`,
  );
  throw new Error(
    `${locator} never moved into the canvas viewport; last box ${JSON.stringify(lastBox)} after ${wheelCalls} wheel ticks; last heading read: ${lastHeadingReadFailure}`,
  );
}

// An editor can reboot while the board settles after a camera move, detaching
// whatever was found in it a moment ago.
async function settledBox(locator: ReturnType<Page["locator"]>) {
  const giveUpAt = Date.now() + 120_000;
  while (Date.now() < giveUpAt) {
    // coercion-ok: a missed poll retries, and the loop throws once time runs out.
    const box = await locator.boundingBox({ timeout: 5_000 }).catch(() => null);
    if (box) return box;
  }
  throw new Error(`${locator} never appeared`);
}

async function stableBox(locator: ReturnType<Page["locator"]>) {
  const deadline = Date.now() + 10_000;
  // coercion-ok: A transient preview reload detaches the locator; the bounded poll retries it.
  let previous = await locator.boundingBox({ timeout: 500 }).catch(() => null);
  let lastBox = previous;
  let stableReads = 0;
  while (Date.now() < deadline) {
    // coercion-ok: A transient preview reload detaches the locator; the bounded poll retries it.
    const box = await locator.boundingBox({ timeout: 500 }).catch(() => null);
    if (
      box &&
      previous &&
      Math.abs(box.x - previous.x) <= 0.5 &&
      Math.abs(box.y - previous.y) <= 0.5 &&
      Math.abs(box.width - previous.width) <= 0.5 &&
      Math.abs(box.height - previous.height) <= 0.5
    ) {
      stableReads += 1;
      if (stableReads >= 2) return box;
    } else {
      stableReads = 0;
    }
    previous = box;
    if (box) lastBox = box;
    await page.waitForTimeout(100);
  }
  throw new Error(
    `${locator} did not settle; last box ${JSON.stringify(lastBox)}`,
  );
}

const tree = page.getByRole("tree", { name: "Layers" });
const editorFrame = (filename: string) =>
  page.frameLocator(
    `[data-screen-shell]:has([data-frame-title][title="${filename}" i]) iframe[data-design-preview-iframe]`,
  );
async function waitForLiveEditor(filename: string) {
  const selector = `[data-screen-shell]:has([data-frame-title][title="${filename}" i]) iframe[data-design-preview-iframe]`;
  await page.waitForFunction(
    (frameSelector) => {
      const frame = document.querySelector<HTMLIFrameElement>(frameSelector);
      const previewDocument = frame?.contentDocument;
      return Boolean(
        frame?.hasAttribute("data-budget-loaded") &&
        previewDocument?.readyState === "complete" &&
        previewDocument.querySelector(
          '[data-agent-native-edit-overlay="shield"]',
        ),
      );
    },
    selector,
    { timeout: 30_000 },
  );
}
async function selectScreenRow(name: string) {
  // A deep selection expands its screen's whole subtree, burying the other
  // screens' rows. One page call: the button disables itself as rows collapse.
  await page.evaluate(() =>
    document
      .querySelector<HTMLButtonElement>(
        '[data-layers-panel-action="collapse"]:not(:disabled)',
      )
      ?.click(),
  );
  await tree.getByRole("button", { name, exact: true }).click();
}
let tracingVisits = false;
async function traceMark(label: string) {
  if (tracingVisits) {
    await page.evaluate((name) => performance.mark("design-qa:" + name), label);
  }
}

async function focusScreen(name: string) {
  await traceMark("escape:" + name);
  await page.keyboard.press("Escape");
  await traceMark("select-screen:" + name);
  await selectScreenRow(name);
  await page.evaluate(() =>
    (document.activeElement as HTMLElement | null)?.blur(),
  );
  await traceMark("zoom-shortcut:" + name);
  await page.keyboard.press("Shift+2");
  await traceMark("settle:" + name);
  await page.waitForTimeout(2500);
  await traceMark("focus-ready:" + name);
}
const worstFrameByStep: Record<string, number> = {};
const stepWindows: { name: string; start: number; end: number }[] = [];
async function step(name: string, run: () => Promise<boolean>) {
  const startedAt = await now();
  let tookEffect = false;
  try {
    tookEffect = await run();
  } catch (error) {
    console.log(`  ${name} threw: ${String(error).slice(0, 200)}`);
  }
  stepWindows.push({ name, start: startedAt, end: await now() });
  if (!tookEffect) {
    failedSteps.push(name);
    if (values.out) {
      await page
        .screenshot({
          timeout: 10_000,
          path: values.out.replace(
            /\.json$/,
            `-${name}-${stepWindows.length}.png`,
          ),
        })
        .catch((error) =>
          console.log(
            `  no screenshot of ${name}: ${String(error).slice(0, 120)}`,
          ),
        );
    }
  }
  worstFrameByStep[name] = Math.max(
    worstFrameByStep[name] ?? 0,
    await worstFrameSince(startedAt),
  );
  return tookEffect;
}

const heapSeries = [await readRendererMemory()];
metrics.editorHeapAfterLoadMB = heapSeries[0]!.editorHeapMB;
metrics.totalHeapAfterLoadMB = heapSeries[0]!.totalHeapMB;
const frameProcesses = heapSeries[0]!.processes - 1;
const measuredIn = `${values.channel} ${browserVersion}, ${
  frameProcesses
    ? `out-of-process frames in ${frameProcesses} renderer(s) besides the editor's`
    : "every frame in the editor's renderer"
}`;
console.log(`Measuring in ${measuredIn}`);
// The editor heap gates assume static previews are out of process, as in Chrome.
if (!frameProcesses) failedSteps.push("previewIsolation");
const refreshesFrom = await now();
const visits = [
  "Nested 2",
  "Absolute 1",
  "Kanban 3",
  "Settings 4",
  "Catalog 2",
  "Article 3",
  "Icons 2",
  "Dashboard 4",
];
let zoomCycleBoots = 0;
let zoomCycleRemounts = 0;

const workloadStart = Date.now();
const profile = values.profile;
if (profile !== "full" && profile !== "without-duplicate")
  throw new Error("Missing workload profile");
const roundsToMeasure = 3;
let completedRounds = 0;
async function visitScreenLayers(names: readonly string[]) {
  for (const name of names) {
    await focusScreen(name);
    const filename = `${name.toLowerCase().replace(" ", "-")}.html`;
    const editor = page.locator(
      `[data-screen-shell]:has([data-frame-title][title="${filename}" i]) iframe[data-design-preview-iframe]`,
    );
    const box = await settledBox(editor);
    // A selected screen's drag surface can cover its content and take the click.
    await page.keyboard.press("Escape");
    await editorFrame(filename)
      .locator('[data-agent-native-edit-overlay="shield"]')
      .first()
      .waitFor({ state: "attached", timeout: 30_000 });
    await page.keyboard.down("ControlOrMeta");
    await page.mouse.click(
      box.x + box.width / 2,
      Math.min(box.y + Math.min(box.height / 2, 200), 680),
    );
    await page.keyboard.up("ControlOrMeta");
    const selectedRows = tree.locator(
      '[role="treeitem"][aria-selected="true"] [data-layer-row-button]',
    );
    const selectedInsideScreen = async () =>
      (await selectedRows.count()) > 0 &&
      (await selectedRows.first().innerText()).trim() !== name;
    if (!(await until(selectedInsideScreen, 10_000))) return false;
    await page.waitForTimeout(1200);
  }
  return true;
}

async function runSession() {
  for (let iteration = 0; iteration < roundsToMeasure; iteration += 1) {
    console.log(`iteration ${iteration + 1}`);
    await focusScreen("Dashboard 2");
    const heading = editorFrame("dashboard-2.html")
      .locator("main header h1")
      .first();
    await settledBox(heading);
    if (
      !(await step("initialZoomAndPan", async () => {
        if (!(await zoomTo(60))) return false;
        await page.keyboard.press("Escape");
        await panToViewportCenter(heading);
        return true;
      }))
    ) {
      return;
    }

    if (
      !(await step("select", async () => {
        const modifier = process.platform === "darwin" ? "Meta" : "Control";
        const details = page.getByRole("button", {
          name: "Typography details",
        });
        for (let attempt = 0; attempt < 2; attempt += 1) {
          await page.keyboard.press("Escape");
          await waitForLiveEditor("dashboard-2.html");
          const selectionCount = await page.evaluate(
            () => (window as any).__budget.selectionEvents.length as number,
          );
          const target = await stableBox(heading);
          const clickedAt = await now();
          await page.keyboard.down(modifier);
          try {
            await page.mouse.click(
              target.x + target.width / 2,
              target.y + target.height / 2,
            );
          } finally {
            await page.keyboard.up(modifier);
          }
          const selected = await page
            .waitForFunction(
              ({ after, filename }) => {
                const events = (window as any).__budget.selectionEvents.slice(
                  after,
                );
                return events.some(
                  (event: { screen: string; tagName: string }) =>
                    event.screen === filename && event.tagName === "h1",
                );
              },
              { after: selectionCount, filename: "dashboard-2.html" },
              { timeout: 1_500 },
            )
            .then(
              () => true,
              (error: unknown) => {
                console.log(`  selection wait rejected: ${String(error)}`);
                if (!(error instanceof errors.TimeoutError)) throw error;
                return false;
              },
            );
          if (!selected) {
            const diagnostic = await page.evaluate(
              (after) => ({
                now: performance.now(),
                events: (
                  window as unknown as {
                    __budget: { selectionEvents: unknown[] };
                  }
                ).__budget.selectionEvents.slice(after),
              }),
              selectionCount,
            );
            console.log(
              `  selection attempt ${attempt + 1}: ${JSON.stringify({ selectionCount, clickedAt, ...diagnostic })}`,
            );
            continue;
          }
          await details.waitFor({ timeout: 5_000 });
          return true;
        }
        throw new Error(
          "canvas click emitted no H1 selection for dashboard-2.html",
        );
      }))
    ) {
      return;
    }
    const original = (await heading.textContent())?.trim() ?? "";
    await step("textEdit", async () => {
      const target = await settledBox(heading);
      await page.mouse.dblclick(
        target.x + target.width / 2,
        target.y + target.height / 2,
        { delay: 100 },
      );
      await editorFrame("dashboard-2.html")
        .locator('[contenteditable="true"]')
        .first()
        .waitFor({ timeout: 10_000 });
      const modifier = process.platform === "darwin" ? "Meta" : "Control";
      await page.keyboard.press(`${modifier}+a`);
      await page.keyboard.type(`Budget ${iteration}`, { delay: 20 });
      await page.keyboard.press(`${modifier}+Enter`);
      await page.waitForTimeout(1500);
      const edited = (await heading.textContent())?.trim();
      await page.keyboard.press(`${modifier}+z`);
      await page.waitForTimeout(2000);
      return (
        edited === `Budget ${iteration}` &&
        (await heading.textContent())?.trim() === original
      );
    });
    await step("color", async () => {
      const computedColor = (el: Element) => getComputedStyle(el).color;
      const originalColor = await heading.evaluate(computedColor);
      const fill = page
        .locator("section")
        .filter({ has: page.getByRole("heading", { name: /^Fill$/i }) })
        .first();
      await fill
        .getByRole("button", { name: "Open color picker" })
        .first()
        .click();
      // The picker opens in the notation its color was written in, and the
      // board's Tailwind v4 palette is OKLCH, so Hex is a mode to choose.
      const modeSelect = page.getByRole("combobox", { name: "Color model" });
      await modeSelect.waitFor({ timeout: 10_000 });
      const hex = page.locator('[aria-label="Hex"]').first();
      if (!(await hex.isVisible())) {
        await modeSelect.click();
        await page.getByRole("option", { name: "Hex", exact: true }).click();
      }
      await hex.fill(iteration % 2 ? "2563EB" : "DC2626");
      await hex.press("Enter");
      const applied = (await hex.inputValue())
        .toUpperCase()
        .includes(iteration % 2 ? "2563EB" : "DC2626");
      await page.keyboard.press("Escape");
      await page.waitForTimeout(1500);
      // Choosing Hex rewrites an OKLCH color as a history step of its own, so
      // undo until the heading is back to the color it started with.
      for (let undo = 0; undo < 3; undo += 1) {
        await page.keyboard.press("ControlOrMeta+z");
        await page.waitForTimeout(1500);
        if ((await heading.evaluate(computedColor)) === originalColor) break;
      }
      return applied;
    });
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    if (profile === "full")
      await step("duplicate", async () => {
        await selectScreenRow("Dashboard 3");
        await page.waitForTimeout(1200);
        const cards = page.locator("[data-screen-card]");
        const before = await cards.count();
        await page.keyboard.press("ControlOrMeta+d");
        const duplicated = await until(
          async () => (await cards.count()) === before + 1,
        );
        await page.waitForTimeout(1500);
        await page.keyboard.press("ControlOrMeta+z");
        const undone = await until(
          async () => (await cards.count()) === before,
        );
        await page.waitForTimeout(1500);
        return duplicated && undone;
      });
    await step("zoomCycle", async () => {
      const startedAt = await now();
      let arrivedEverywhere = true;
      for (const zoom of [13, 31, 7, 145, 10]) {
        arrivedEverywhere = (await zoomTo(zoom)) && arrivedEverywhere;
      }
      zoomCycleBoots += await countSince("liveInserts", startedAt);
      zoomCycleRemounts += await countSince("previewRemounts", startedAt);
      return arrivedEverywhere;
    });
    const start = (iteration * 3) % visits.length;
    const visit = () => visitScreenLayers(visits.slice(start, start + 3));
    const traceOutput = values.out;
    if (iteration === 0 && traceOutput) {
      const session = await browser.newBrowserCDPSession();
      const finished = new Promise<string>((resolve, reject) => {
        session.once("Tracing.tracingComplete", (event) => {
          if (!event.stream || event.dataLossOccurred) {
            reject(new Error("Chromium trace incomplete"));
            return;
          }
          resolve(event.stream);
        });
      });
      try {
        await session.send("Tracing.start", {
          transferMode: "ReturnAsStream",
          traceConfig: {
            excludedCategories: ["*"],
            includedCategories: [
              "blink.user_timing",
              "devtools.timeline",
              "v8",
            ],
          },
        });
        tracingVisits = true;
        try {
          await traceMark("visits-start");
          await step("visits", visit);
          await traceMark("visits-end");
        } finally {
          tracingVisits = false;
          await session.send("Tracing.end");
        }
        const handle = await finished;
        const slices: Buffer[] = [];
        let bytes = 0;
        try {
          for (;;) {
            const chunk = await session.send("IO.read", {
              handle,
              size: 1048576,
            });
            const buffer = Buffer.from(
              chunk.data,
              chunk.base64Encoded ? "base64" : "utf8",
            );
            bytes += buffer.length;
            if (bytes > 128 * 1024 * 1024)
              throw new Error("Chrome trace exceeded collection limit");
            slices.push(buffer);
            if (chunk.eof) break;
          }
        } finally {
          await session.send("IO.close", { handle });
        }
        const trace = JSON.parse(Buffer.concat(slices).toString("utf8")) as {
          traceEvents: Array<{
            name: string;
            cat: string;
            ts: number;
            dur?: number;
            pid: number;
            tid: number;
            args?: { data?: { type?: string } };
          }>;
        };
        const marks = trace.traceEvents
          .filter((event) => event.name.startsWith("design-qa:"))
          .sort((a, b) => a.ts - b.ts);
        if (marks.length < 2)
          throw new Error("No tracing marks found in the browser");
        const intervals = marks.slice(0, -1).map((mark, i) => {
          const next = marks[i + 1];
          if (!next) throw new Error("Missing trailing trace mark");
          const events = trace.traceEvents
            .filter(
              (event) =>
                event.pid === mark.pid &&
                event.tid === mark.tid &&
                event.ts >= mark.ts &&
                event.ts < next.ts &&
                (event.dur ?? 0) >= 1000,
            )
            .sort((a, b) => (b.dur ?? 0) - (a.dur ?? 0));
          const slowest = events.slice(0, 30).map((event) => ({
            name: event.name,
            category: event.cat,
            startMs: (event.ts - mark.ts) / 1000,
            durationMs: (event.dur ?? 0) / 1000,
            eventType: event.args?.data?.type,
          }));
          return {
            start: mark.name,
            end: next.name,
            elapsedMs: (next.ts - mark.ts) / 1000,
            slowest,
          };
        });
        writeFileSync(
          traceOutput + ".visit-trace-" + iteration + ".json",
          JSON.stringify({
            bytes,
            entries: trace.traceEvents.length,
            intervals,
          }),
        );
      } finally {
        await session.detach();
      }
    } else {
      await step("visits", visit);
    }
    await page.keyboard.press("Escape");
    await step("finalZoom", () => zoomTo(8));
    const memory = await readRendererMemory();
    heapSeries.push(memory);
    completedRounds++;
    if (values.out) {
      appendFileSync(
        values.out + ".ndjson",
        JSON.stringify({
          completedRounds,
          profile,
          counters: await page.evaluate(() =>
            (
              window as Window & { __qaRetainedCounts: () => unknown }
            ).__qaRetainedCounts(),
          ),
          mainDom: await cdp.send("Memory.getDOMCounters"),
          elapsedMs: Date.now() - workloadStart,
          memory,
          failedSteps: [...new Set(failedSteps)],
          worstFrameByStep,
        }) + "\n",
      );
    }
  }
}

try {
  await runSession();
} catch (error) {
  console.error("runtime budget session failed", error);
  if (values.out) {
    await page.screenshot({
      path: values.out + ".failure.png",
      timeout: 10000,
    });
    const board = await page.evaluate(() => ({
      focus: document.activeElement?.outerHTML.slice(0, 400),
      dialogs: Array.from(document.querySelectorAll('[role="dialog"]'), (el) =>
        el.textContent?.slice(0, 200),
      ),
      selected: Array.from(
        document.querySelectorAll('[role="treeitem"][aria-selected="true"]'),
        (el) => el.getAttribute("aria-label") ?? el.textContent?.slice(0, 100),
      ),
      screens: Array.from(document.querySelectorAll("[data-screen-shell]")).map(
        (shell) => {
          const title = shell
            .querySelector("[data-frame-title]")
            ?.getAttribute("title");
          const box = shell.getBoundingClientRect();
          return {
            title,
            rect: [box.x, box.y, box.width, box.height],
            live: shell.querySelectorAll("iframe[data-design-preview-iframe]")
              .length,
            preview: shell.querySelectorAll(
              "iframe[data-screen-static-preview]",
            ).length,
          };
        },
      ),
    }));
    writeFileSync(values.out + ".failure-state.json", JSON.stringify(board));
  }
  failedSteps.push(`session (${String(error).split("\n")[0]?.slice(0, 160)})`);
}

const workloadElapsedMs = Date.now() - workloadStart;
if (completedRounds !== roundsToMeasure)
  failedSteps.push("eight-round workload incomplete");
metrics.workloadElapsedMs = workloadElapsedMs;
metrics.completedRounds = completedRounds;
await page.waitForTimeout(4000);
metrics.liveEditorsAfterSettle = await page
  .locator("iframe[data-design-preview-iframe]")
  .count();
// Each refresh is named by the step it happened in, so a failing count points at the change.
const refreshes = (
  await page.evaluate(
    () =>
      (
        window as unknown as {
          __budget: {
            refreshes: {
              at: number;
              screen: string;
              from: string;
              to: string;
              previous: object;
              next: object;
            }[];
          };
        }
      ).__budget.refreshes,
  )
)
  .filter((refresh) => refresh.at >= refreshesFrom)
  .map((refresh) => ({
    screen: refresh.screen,
    change: `${refresh.from} → ${refresh.to}`,
    previous: refresh.previous,
    next: refresh.next,
    step:
      stepWindows.find(
        (window) => refresh.at >= window.start && refresh.at <= window.end,
      )?.name ?? "between steps",
  }));
const sourceCacheTransitions = await page.evaluate(
  (targets) => {
    const marks = performance.getEntriesByName(
      "qa-source-cache-transition",
    ) as PerformanceMark[];
    const retained = marks
      .filter((mark) => mark.detail?.reason === "visible-retained-preview")
      .map((mark) => mark.detail.id);
    return performance
      .getEntriesByName("qa-source-cache-transition")
      .flatMap((mark) => {
        const { detail } = mark as PerformanceMark;
        if (
          !detail ||
          (!targets.includes(detail.id) && !retained.includes(detail.id))
        )
          return [];
        return [{ at: mark.startTime, ...detail }];
      });
  },
  refreshes.flatMap(({ next }) =>
    "sourceId" in next && typeof next.sourceId === "string"
      ? [next.sourceId]
      : [],
  ),
);
if (values.out) {
  writeFileSync(
    values.out + ".source-transitions.json",
    JSON.stringify(sourceCacheTransitions),
  );
}
metrics.visibleRefreshes = refreshes.length;
metrics.editorBootsPerZoomCycle = zoomCycleBoots / completedRounds;
metrics.previewRemountsPerZoomCycle = zoomCycleRemounts / completedRounds;
const end = heapSeries[heapSeries.length - 1]!;
metrics.editorHeapEndMB = end.editorHeapMB;
metrics.totalHeapEndMB = end.totalHeapMB;
metrics.editorDocumentsEnd = end.editorDocuments;
metrics.totalDocumentsEnd = end.totalDocuments;
// The first iteration fills caches; growth after it is what a long session keeps paying.
const afterWarmUp = heapSeries.slice(2);
const growthPerIteration = (heapMB: (read: RendererMemory) => number) =>
  afterWarmUp.length > 1
    ? (heapMB(afterWarmUp[afterWarmUp.length - 1]!) - heapMB(afterWarmUp[0]!)) /
      (afterWarmUp.length - 1)
    : Number.NaN;
metrics.editorHeapGrowthPerIterationMB = growthPerIteration(
  (read) => read.editorHeapMB,
);
metrics.totalHeapGrowthPerIterationMB = growthPerIteration(
  (read) => read.totalHeapMB,
);
for (const [name, worst] of Object.entries(worstFrameByStep)) {
  metrics[`${name}WorstFrameMs`] = worst;
}
if (values.out && completedRounds === roundsToMeasure && !failedSteps.length) {
  const revisitStart = await now();
  const success = await step("revisit", () =>
    visitScreenLayers(["Settings 4", "Catalog 2", "Article 3"]),
  );
  await page.keyboard.press("Escape");
  if (!(await zoomTo(8))) failedSteps.push("post-revisit zoom");
  const heap = await readRendererMemory();
  const memos = await page.evaluate(() =>
    (
      window as Window & { __qaContentMemos: (release: boolean) => unknown }
    ).__qaContentMemos(false),
  );
  writeFileSync(
    values.out + ".revisit.json",
    JSON.stringify({
      success,
      heap,
      memos,
      ms: (await now()) - revisitStart,
      worstFrameMs: await worstFrameSince(revisitStart),
    }),
  );
}
if (values.out) {
  const counts = [...requestsByFile.values()];
  const started = counts.reduce((sum, count) => sum + count, 0);
  if (started === 0) throw new Error("No file-scoped source requests observed");
  const deliveredVersions = await page.evaluate(() => {
    const seenFiles = new Set<string>();
    const seenVersions = new Map<string, Set<string>>();
    const counts = {
      firstReads: 0,
      newVersions: 0,
      repeatPreview: 0,
      repeatRequired: 0,
      discarded: 0,
    };
    for (const entry of performance.getEntriesByName(
      "qa-source-read-response",
    )) {
      const read = (entry as PerformanceMark).detail as {
        id: string;
        version: string;
        priority: "preview" | "required";
        accepted: boolean;
      };
      if (!read.accepted) {
        counts.discarded++;
        continue;
      }
      if (typeof read.version !== "string" || !read.version)
        throw new Error("Source response did not include a version");
      const versions = seenVersions.get(read.id) ?? new Set<string>();
      if (versions.has(read.version)) {
        counts[
          read.priority === "preview" ? "repeatPreview" : "repeatRequired"
        ]++;
      } else if (seenFiles.has(read.id)) {
        counts.newVersions++;
      } else {
        counts.firstReads++;
      }
      seenFiles.add(read.id);
      versions.add(read.version);
      seenVersions.set(read.id, versions);
    }
    return counts;
  });
  if (deliveredVersions.firstReads === 0)
    throw new Error("No delivered source versions observed");
  writeFileSync(
    values.out + ".source-http.json",
    JSON.stringify({
      started,
      deliveredVersions,
      zoomCoverage,
      affectedFiles: counts.length,
      repeated: started - counts.length,
      maxPerFile: Math.max(...counts),
      responseCounts: Object.fromEntries(sourceResponses),
      finished: sourceRequestsFinished,
      transportFailures: sourceRequestsFailed,
      stillPending: started - sourceRequestsFinished - sourceRequestsFailed,
    }),
  );
}
await browser.close();
await deleteSeededDesign();
console.log(
  `session took ${Math.round((Date.now() - sessionStartedAt) / 1000)}s`,
);

const format = (value: number | undefined) =>
  value === undefined || Number.isNaN(value)
    ? "missing"
    : String(Math.round(value * 10) / 10);
// A metric the session failed to produce counts as over its gate.
const gateRows = Object.entries(budgets.gates).map(([name, { max, why }]) => {
  const value = metrics[name];
  const over = value === undefined || Number.isNaN(value) || value > max;
  return { name, value, max, why, over };
});
const overBudget = gateRows.filter((row) => row.over);
const table = [
  `Measured in ${measuredIn}.`,
  "",
  "| Gate | Measured | Max | Result | Why |",
  "| --- | --- | --- | --- | --- |",
  ...gateRows.map(
    (row) =>
      `| ${row.name} | ${format(row.value)} | ${row.max} | ${row.over ? "over" : "ok"} | ${row.why} |`,
  ),
  "",
  "| Reported only | Measured |",
  "| --- | --- |",
  ...budgets.reported.map((name) => `| ${name} | ${format(metrics[name])} |`),
].join("\n");
const verdict = failedSteps.length
  ? `Could not measure: ${[...new Set(failedSteps)].join(", ")} did not take effect.`
  : overBudget.length
    ? `Over budget: ${overBudget.map((row) => row.name).join(", ")}.`
    : "Within budget.";
const refreshLines = refreshes.map(
  (refresh) => `- ${refresh.step}: ${refresh.screen} (${refresh.change})`,
);
console.log(`\n${table}\n\n${verdict}`);
if (refreshLines.length)
  console.log(`\nRefreshes:\n${refreshLines.join("\n")}`);
if (values.out) {
  writeFileSync(
    values.out,
    JSON.stringify(
      {
        designId,
        browser: {
          channel: values.channel,
          version: browserVersion,
          frameProcesses,
        },
        metrics,
        heapSeries,
        failedSteps,
        refreshes,
      },
      null,
      2,
    ),
  );
}
if (values.summary) {
  appendFileSync(
    values.summary,
    `## Design runtime budget\n\n${table}\n\n${verdict}\n`,
  );
}
process.exitCode = failedSteps.length ? 2 : overBudget.length ? 1 : 0;
